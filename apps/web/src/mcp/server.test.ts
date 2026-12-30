import { afterEach, describe, expect, it, vi } from 'vitest';
import { MCP_URL, TOOLS } from './catalog';
import { handleMcpRequest, MODERN_VERSION, SUPPORTED_VERSIONS } from './server';
import { DEPUTY_ID, fakeRest, TEST_ENV } from './testData';

const NOW = () => new Date('2026-12-30T12:00:00Z');

function deps(rest = fakeRest(), env: Record<string, string | undefined> = TEST_ENV) {
  return { env, fetch: rest.fetch, now: NOW };
}

/** A client of the earlier revisions: no version in the body, no extra headers. */
function legacy(body: unknown, headers: Record<string, string> = {}) {
  return new Request(MCP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

/** A client of the current revision: version and capabilities in the body, mirrored in headers. */
function modern(method: string, params: Record<string, unknown> = {}, headers = {}) {
  const name: Record<string, string> =
    typeof params.name === 'string' ? { 'Mcp-Name': params.name } : {};
  return new Request(MCP_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'MCP-Protocol-Version': MODERN_VERSION,
      'Mcp-Method': method,
      ...name,
      ...headers,
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method,
      params: {
        ...params,
        _meta: {
          'io.modelcontextprotocol/protocolVersion': MODERN_VERSION,
          'io.modelcontextprotocol/clientCapabilities': {},
          ...(params._meta as object),
        },
      },
    }),
  });
}

async function send(request: Request, using = deps()) {
  const response = await handleMcpRequest(request, using);
  const text = await response.text();
  return { response, body: text ? JSON.parse(text) : null };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('earlier revisions (initialize handshake)', () => {
  it('answers initialize with the version asked, the tools capability and the rules', async () => {
    const { response, body } = await send(
      legacy({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test' } },
      })
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(response.headers.get('mcp-session-id')).toBeNull();
    expect(body).toMatchObject({
      jsonrpc: '2.0',
      id: 1,
      result: {
        protocolVersion: '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'debaixo-dolho' },
      },
    });
    expect(body.result.instructions).toContain('nunca atribuas um voto a um deputado');
  });

  it('offers its newest earlier revision when it does not know the one asked', async () => {
    const { body } = await send(
      legacy({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '1999-01-01' },
      })
    );
    expect(body.result.protocolVersion).toBe('2025-11-25');
  });

  it('accepts the initialized notification with no body', async () => {
    const { response, body } = await send(
      legacy({ jsonrpc: '2.0', method: 'notifications/initialized' })
    );
    expect(response.status).toBe(202);
    expect(body).toBeNull();
  });

  it('answers ping', async () => {
    const { body } = await send(legacy({ jsonrpc: '2.0', id: 'a', method: 'ping' }));
    expect(body).toEqual({ jsonrpc: '2.0', id: 'a', result: {} });
  });

  it('lists the tools in a fixed order, each with a strict schema', async () => {
    const { body } = await send(legacy({ jsonrpc: '2.0', id: 2, method: 'tools/list' }));
    expect(body.result.tools.map((tool: { name: string }) => tool.name)).toEqual([
      'procurar_iniciativas',
      'obter_iniciativa',
      'procurar_votacoes',
      'obter_votacao',
      'procurar_deputados',
      'obter_deputado',
      'agenda',
      'diplomas',
      'perguntas_ao_governo',
      'peticoes',
      'estado_dos_dados',
    ]);
    for (const tool of body.result.tools) {
      expect(tool.inputSchema.type).toBe('object');
      expect(tool.inputSchema.additionalProperties).toBe(false);
      expect(tool.annotations.readOnlyHint).toBe(true);
    }
    expect(body.result.resultType).toBeUndefined();
  });

  it('calls a tool and returns compact JSON as text', async () => {
    const { response, body } = await send(
      legacy({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'obter_votacao', arguments: { id: '700001' } },
      })
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('public, max-age=300');
    expect(body.result.isError).toBe(false);
    expect(body.result.content).toHaveLength(1);
    expect(body.result.content[0].type).toBe('text');
    expect(body.result.content[0].text).not.toContain('\n');
    const answer = JSON.parse(body.result.content[0].text);
    expect(answer.votacao.posicoes_por_grupo_parlamentar.a_favor).toEqual(['AAA', 'BBB']);
    expect(answer.url).toBe('https://debaixo-dolho.vercel.app/votacoes/700001');
  });

  it('answers an unknown method with «method not found»', async () => {
    const { body } = await send(legacy({ jsonrpc: '2.0', id: 4, method: 'resources/list' }));
    expect(body).toEqual({
      jsonrpc: '2.0',
      id: 4,
      error: { code: -32601, message: 'Method not found' },
    });
  });

  it('has no method that writes', async () => {
    for (const method of ['tools/update', 'resources/write', 'sampling/createMessage']) {
      const { body } = await send(legacy({ jsonrpc: '2.0', id: 5, method }));
      expect(body.error.code).toBe(-32601);
    }
  });

  it('refuses a version in the header that it does not serve', async () => {
    const { response, body } = await send(
      legacy(
        { jsonrpc: '2.0', id: 6, method: 'tools/list' },
        { 'MCP-Protocol-Version': '2024-01-01' }
      )
    );
    expect(response.status).toBe(400);
    expect(body.error.code).toBe(-32022);
    expect(body.error.data.supported).toEqual(SUPPORTED_VERSIONS);
  });
});

describe('current revision (stateless, 2026-07-28)', () => {
  it('answers server/discover with versions, capabilities and identity', async () => {
    const { response, body } = await send(modern('server/discover'));
    expect(response.status).toBe(200);
    expect(body.result).toMatchObject({
      resultType: 'complete',
      supportedVersions: ['2026-07-28', '2025-11-25', '2025-06-18', '2025-03-26'],
      capabilities: { tools: {} },
      ttlMs: 3600000,
      cacheScope: 'public',
      _meta: { 'io.modelcontextprotocol/serverInfo': { name: 'debaixo-dolho', version: '1.0.0' } },
    });
    expect(body.result.instructions).toContain('«sem dados»');
  });

  it('lists the tools with caching hints', async () => {
    const { body } = await send(modern('tools/list'));
    expect(body.result.resultType).toBe('complete');
    expect(body.result.tools).toHaveLength(TOOLS.length);
    expect(body.result.ttlMs).toBeGreaterThan(0);
    expect(body.result.cacheScope).toBe('public');
  });

  it('calls a tool', async () => {
    const { body } = await send(
      modern('tools/call', { name: 'procurar_iniciativas', arguments: { texto: 'habitação' } })
    );
    expect(body.result.resultType).toBe('complete');
    expect(body.result.isError).toBe(false);
    expect(JSON.parse(body.result.content[0].text).resultados[0].id).toBe('900001');
  });

  it('accepts a tool name sent in the Base64 form of the header', async () => {
    const { body } = await send(
      modern('tools/call', { name: 'agenda' }, { 'Mcp-Name': `=?base64?${btoa('agenda')}?=` })
    );
    expect(body.result.isError).toBe(false);
  });

  it('answers an unknown method with 404 and «method not found»', async () => {
    const { response, body } = await send(modern('initialize'));
    expect(response.status).toBe(404);
    expect(body.error).toEqual({ code: -32601, message: 'Method not found' });
  });

  it('refuses a version it does not serve and lists the ones it does', async () => {
    const { response, body } = await send(
      modern(
        'tools/list',
        { _meta: { 'io.modelcontextprotocol/protocolVersion': '2027-01-01' } },
        { 'MCP-Protocol-Version': '2027-01-01' }
      )
    );
    expect(response.status).toBe(400);
    expect(body.error.code).toBe(-32022);
    expect(body.error.data).toEqual({ supported: SUPPORTED_VERSIONS, requested: '2027-01-01' });
  });

  it.each([
    [
      'the version header differs from the body',
      'tools/list',
      {},
      { 'MCP-Protocol-Version': '2025-11-25' },
    ],
    ['the method header differs from the body', 'tools/list', {}, { 'Mcp-Method': 'tools/call' }],
    [
      'the name header differs from the body',
      'tools/call',
      { name: 'agenda' },
      { 'Mcp-Name': 'diplomas' },
    ],
  ])('answers «header mismatch» when %s', async (_case, method, params, headers) => {
    const { response, body } = await send(modern(method, params, headers));
    expect(response.status).toBe(400);
    expect(body.error.code).toBe(-32020);
  });

  it('answers «header mismatch» when a required header is missing', async () => {
    const request = modern('tools/call', { name: 'agenda' });
    request.headers.delete('Mcp-Name');
    const { response, body } = await send(request);
    expect(response.status).toBe(400);
    expect(body.error.code).toBe(-32020);
  });

  it('asks for the client capabilities', async () => {
    const request = new Request(MCP_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'MCP-Protocol-Version': MODERN_VERSION,
        'Mcp-Method': 'tools/list',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/list',
        params: { _meta: { 'io.modelcontextprotocol/protocolVersion': MODERN_VERSION } },
      }),
    });
    const { response, body } = await send(request);
    expect(response.status).toBe(400);
    expect(body.error.code).toBe(-32602);
  });
});

describe('errors', () => {
  it('answers a body that is not JSON with a parse error', async () => {
    const { response, body } = await send(legacy('{"jsonrpc": "2.0", "method"'));
    expect(response.status).toBe(400);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(body).toMatchObject({ jsonrpc: '2.0', id: null, error: { code: -32700 } });
  });

  it.each([
    ['a batch', [{ jsonrpc: '2.0', id: 1, method: 'ping' }]],
    ['no jsonrpc version', { id: 1, method: 'ping' }],
    ['no method', { jsonrpc: '2.0', id: 1 }],
    ['an id that is an object', { jsonrpc: '2.0', id: {}, method: 'ping' }],
    ['a text', 'ping'],
  ])('answers %s with «invalid request»', async (_case, message) => {
    const { response, body } = await send(legacy(JSON.stringify(message)));
    expect(response.status).toBe(400);
    expect(body.error.code).toBe(-32600);
  });

  it('answers params that are not an object with «invalid params»', async () => {
    const { body } = await send(
      legacy({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: [1] })
    );
    expect(body.error.code).toBe(-32602);
  });

  it('refuses a body that is not declared as JSON', async () => {
    const request = new Request(MCP_URL, { method: 'POST', body: 'jsonrpc=2.0' });
    const { response } = await send(request);
    expect(response.status).toBe(415);
  });

  it('refuses a body that is too large', async () => {
    const big = { jsonrpc: '2.0', id: 1, method: 'ping', params: { filler: 'x'.repeat(20000) } };
    const { response } = await send(legacy(big));
    expect(response.status).toBe(413);
  });

  it('answers an unknown tool as a protocol error, without touching the database', async () => {
    const rest = fakeRest();
    const { body } = await send(
      legacy({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'apagar_tudo' } }),
      deps(rest)
    );
    expect(body.error).toEqual({ code: -32602, message: 'Unknown tool.' });
    expect(rest.calls).toHaveLength(0);
  });

  it('answers wrong arguments as a tool error the model can correct', async () => {
    const rest = fakeRest();
    const { response, body } = await send(
      legacy({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'procurar_iniciativas', arguments: { limite: 500, ordenar: 'melhor' } },
      }),
      deps(rest)
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(body.result.isError).toBe(true);
    expect(JSON.parse(body.result.content[0].text).detalhes).toEqual([
      '«ordenar»: argumento desconhecido.',
      '«limite»: tem de estar entre 1 e 30.',
    ]);
    expect(rest.calls).toHaveLength(0);
  });

  it('answers a database failure as a tool error, with no detail of the failure', async () => {
    const rest = fakeRest({
      initiatives: () => new Response('{"message":"secret detail"}', { status: 500 }),
    });
    const { body } = await send(
      legacy({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'procurar_iniciativas' },
      }),
      deps(rest)
    );
    expect(body.result.isError).toBe(true);
    expect(body.result.content[0].text).toContain('Não foi possível ler os dados agora.');
    expect(body.result.content[0].text).not.toContain('secret detail');
  });

  it('answers the same way when the database is not configured', async () => {
    const { body } = await send(
      legacy({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'agenda' } }),
      deps(fakeRest(), {})
    );
    expect(body.result.isError).toBe(true);
  });
});

describe('other HTTP methods', () => {
  it('explains itself to a person who opens the address', async () => {
    const response = await handleMcpRequest(new Request(MCP_URL), deps());
    const text = await response.text();
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(text).toContain('servidor MCP');
    expect(text).toContain('In English');
    for (const tool of TOOLS) expect(text).toContain(tool.name);
  });

  it('tells a client that asks for a stream that there is none', async () => {
    const request = new Request(MCP_URL, { headers: { Accept: 'text/event-stream' } });
    const response = await handleMcpRequest(request, deps());
    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBe('GET, POST, OPTIONS');
  });

  it.each(['DELETE', 'PUT', 'PATCH'])('refuses %s', async (method) => {
    const rest = fakeRest();
    const response = await handleMcpRequest(new Request(MCP_URL, { method }), deps(rest));
    expect(response.status).toBe(405);
    expect(rest.calls).toHaveLength(0);
  });

  it('answers the CORS preflight for any origin', async () => {
    const request = new Request(MCP_URL, {
      method: 'OPTIONS',
      headers: { Origin: 'https://example.org', 'Access-Control-Request-Method': 'POST' },
    });
    const response = await handleMcpRequest(request, deps());
    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(response.headers.get('access-control-allow-methods')).toBe('GET, POST, OPTIONS');
    expect(response.headers.get('access-control-allow-headers')).toBe('*');
  });
});

describe('privacy', () => {
  const question = 'pergunta-privada-de-exemplo';
  const requests = () => [
    legacy({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'procurar_iniciativas', arguments: { texto: question } },
    }),
    legacy({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'procurar_iniciativas', arguments: { texto: question, limite: 99 } },
    }),
    legacy(`{"texto": "${question}"`),
    modern(
      'tools/call',
      { name: 'peticoes', arguments: { texto: question } },
      { 'Mcp-Name': 'agenda' }
    ),
  ];

  it('never logs what was asked', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) =>
      vi.spyOn(console, level).mockImplementation(() => {})
    );
    for (const request of requests()) await handleMcpRequest(request, deps());
    await handleMcpRequest(
      requests()[0],
      deps(fakeRest({ initiatives: () => new Response('{}', { status: 500 }) }))
    );
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });

  it('never repeats what was asked in an error', async () => {
    for (const request of requests().slice(1)) {
      const response = await handleMcpRequest(request, deps());
      expect(await response.text()).not.toContain(question);
    }
  });

  it('sets no cookie and opens no session', async () => {
    const all = [...requests(), new Request(MCP_URL), new Request(MCP_URL, { method: 'OPTIONS' })];
    for (const request of all) {
      const response = await handleMcpRequest(request, deps());
      expect(response.headers.get('set-cookie')).toBeNull();
      expect(response.headers.get('mcp-session-id')).toBeNull();
    }
  });

  it('never returns the birth date of a deputy', async () => {
    for (const [name, args] of [
      ['obter_deputado', { id: DEPUTY_ID }],
      ['procurar_deputados', {}],
      ['obter_iniciativa', { id: '900001' }],
    ] as const) {
      const { body } = await send(
        legacy({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } })
      );
      expect(body.result.isError).toBe(false);
      expect(body.result.content[0].text).not.toContain('birth_date');
      expect(body.result.content[0].text).not.toContain('1970-01-01');
    }
  });
});
