/**
 * The MCP endpoint: one stateless JSON-RPC request per POST, answered as JSON.
 *
 * It follows the 2026-07-28 revision (no handshake, version and capabilities in each request,
 * `server/discover`) and still answers clients of the earlier revisions, which open with
 * `initialize`. There are no sessions, no cookies and no streams.
 *
 * What a person asks is private. This module never logs, and its errors never repeat the
 * request back.
 */

import { INSTRUCTIONS, MCP_URL, SERVER_INFO, SITE_URL, TOOLS } from './catalog.js';
import { createRestGet, type Env, type Fetch } from './rest.js';
import { callTool, isKnownTool } from './tools.js';

export interface ServerDeps {
  env: Env;
  fetch: Fetch;
  now?: () => Date;
}

export const MODERN_VERSION = '2026-07-28';
/** Revisions that open with `initialize`, newest first. */
export const LEGACY_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];
export const SUPPORTED_VERSIONS = [MODERN_VERSION, ...LEGACY_VERSIONS];

const META_VERSION = 'io.modelcontextprotocol/protocolVersion';
const META_CAPABILITIES = 'io.modelcontextprotocol/clientCapabilities';
const META_SERVER = 'io.modelcontextprotocol/serverInfo';

const MAX_BODY_BYTES = 16 * 1024;
const LIST_TTL_MS = 60 * 60 * 1000;
const RESULT_CACHE = 'public, max-age=300';

const PARSE_ERROR = -32700;
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
const INTERNAL_ERROR = -32603;
const HEADER_MISMATCH = -32020;
const UNSUPPORTED_VERSION = -32022;

type JsonObject = Record<string, unknown>;
type Id = string | number | null;

/**
 * Any site may call this endpoint: it is public, read-only and uses no cookies, so there is
 * no origin to refuse and nothing for another origin to steal.
 */
const BASE_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': '*',
  'X-Content-Type-Options': 'nosniff',
};

function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function json(status: number, body: unknown, cache = 'no-store'): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...BASE_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cache,
    },
  });
}

function failure(status: number, id: Id, code: number, message: string, data?: unknown): Response {
  return json(status, {
    jsonrpc: '2.0',
    id,
    error: { code, message, ...(data === undefined ? {} : { data }) },
  });
}

function explanation(): string {
  return [
    "Debaixo d'olho — servidor MCP (Model Context Protocol)",
    '',
    'Este endereço é para assistentes de IA: dá-lhes, só para leitura, os dados oficiais do',
    'Parlamento português que o site mostra. As votações são registadas por grupo parlamentar,',
    'nunca por deputado; não há notas nem classificações; o que falta vem como «sem dados».',
    '',
    `Para o usar, junta ${MCP_URL} ao teu assistente como servidor MCP (HTTP).`,
    'Os pedidos são JSON-RPC enviados por POST. Não há sessões nem cookies.',
    '',
    `Ferramentas: ${TOOLS.map((tool) => tool.name).join(', ')}.`,
    '',
    `Regras e exemplos: ${SITE_URL}/dados`,
    `Resumo para modelos de linguagem: ${SITE_URL}/llms.txt`,
    '',
    'In English: a public, read-only MCP server with official data from the Portuguese',
    'Parliament. Send JSON-RPC requests by POST (Streamable HTTP, stateless). Votes are recorded',
    'per parliamentary group, never per member; there are no scores or rankings.',
    '',
  ].join('\n');
}

/** `Mcp-Name` may arrive as `=?base64?…?=` when the name is not plain ASCII. */
function decodeHeader(value: string): string {
  const match = /^=\?base64\?(.*)\?=$/.exec(value);
  if (!match) return value;
  try {
    const bytes = Uint8Array.from(atob(match[1]), (character) => character.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return value;
  }
}

function toolResult(payload: unknown, isError: boolean): JsonObject {
  return { content: [{ type: 'text', text: JSON.stringify(payload) }], isError };
}

interface Reply {
  result: JsonObject;
  /** Lists and discovery may be kept by the client; answers to calls carry no hint. */
  cacheable?: boolean;
  failed?: boolean;
}

async function runTool(params: JsonObject, deps: ServerDeps): Promise<Reply> {
  try {
    const outcome = await callTool(String(params.name), params.arguments, {
      get: createRestGet(deps.env, deps.fetch),
      now: deps.now?.() ?? new Date(),
    });
    if (outcome.ok) return { result: toolResult(outcome.answer, false) };
    return {
      failed: true,
      result: toolResult(
        {
          erro: 'Argumentos inválidos.',
          detalhes: outcome.errors,
          ajuda: 'Corrige os argumentos segundo o inputSchema da ferramenta e volta a pedir.',
        },
        true
      ),
    };
  } catch {
    return {
      failed: true,
      result: toolResult(
        {
          erro: 'Não foi possível ler os dados agora.',
          ajuda: 'Tenta mais tarde. Não respondas de memória: diz que não foi possível confirmar.',
          url: SITE_URL,
        },
        true
      ),
    };
  }
}

function listTools(): Reply {
  return { result: { tools: TOOLS }, cacheable: true };
}

function respond(id: Id, reply: Reply, modern: boolean): Response {
  const result = modern
    ? {
        resultType: 'complete',
        ...reply.result,
        ...(reply.cacheable ? { ttlMs: LIST_TTL_MS, cacheScope: 'public' } : {}),
        _meta: { [META_SERVER]: SERVER_INFO },
      }
    : reply.result;
  return json(200, { jsonrpc: '2.0', id, result }, reply.failed ? 'no-store' : RESULT_CACHE);
}

function checkToolCall(params: JsonObject): string | null {
  if (typeof params.name !== 'string') return 'tools/call: «name» is required.';
  if (!isKnownTool(params.name)) return 'Unknown tool.';
  if (params.arguments !== undefined && !isObject(params.arguments)) {
    return 'tools/call: «arguments» must be an object.';
  }
  return null;
}

async function handleModern(
  request: Request,
  id: Id,
  method: string,
  params: JsonObject,
  deps: ServerDeps
): Promise<Response> {
  const meta = isObject(params._meta) ? params._meta : {};
  const version = meta[META_VERSION];
  const headerVersion = request.headers.get('mcp-protocol-version');

  if (typeof version !== 'string') {
    return failure(400, id, INVALID_PARAMS, `Missing params._meta["${META_VERSION}"].`);
  }
  if (headerVersion !== version) {
    return failure(
      400,
      id,
      HEADER_MISMATCH,
      'Header mismatch: MCP-Protocol-Version must be present and equal the version in _meta.'
    );
  }
  if (version !== MODERN_VERSION) {
    return failure(400, id, UNSUPPORTED_VERSION, 'Unsupported protocol version', {
      supported: SUPPORTED_VERSIONS,
      requested: version,
    });
  }
  if (request.headers.get('mcp-method') !== method) {
    return failure(
      400,
      id,
      HEADER_MISMATCH,
      'Header mismatch: Mcp-Method must be present and equal the method in the body.'
    );
  }
  if (!isObject(meta[META_CAPABILITIES])) {
    return failure(400, id, INVALID_PARAMS, `Missing params._meta["${META_CAPABILITIES}"].`);
  }

  if (method === 'server/discover') {
    return respond(
      id,
      {
        cacheable: true,
        result: {
          supportedVersions: SUPPORTED_VERSIONS,
          capabilities: { tools: {} },
          instructions: INSTRUCTIONS,
        },
      },
      true
    );
  }
  if (method === 'tools/list') return respond(id, listTools(), true);
  if (method === 'tools/call') {
    const name = request.headers.get('mcp-name');
    if (name === null || decodeHeader(name) !== params.name) {
      return failure(
        400,
        id,
        HEADER_MISMATCH,
        'Header mismatch: Mcp-Name must be present and equal params.name.'
      );
    }
    const problem = checkToolCall(params);
    if (problem) return failure(400, id, INVALID_PARAMS, problem);
    return respond(id, await runTool(params, deps), true);
  }
  return failure(404, id, METHOD_NOT_FOUND, 'Method not found');
}

async function handleLegacy(
  request: Request,
  id: Id,
  method: string,
  params: JsonObject,
  deps: ServerDeps
): Promise<Response> {
  const headerVersion = request.headers.get('mcp-protocol-version');
  if (headerVersion !== null && !LEGACY_VERSIONS.includes(headerVersion)) {
    return failure(400, id, UNSUPPORTED_VERSION, 'Unsupported protocol version', {
      supported: SUPPORTED_VERSIONS,
      requested: headerVersion,
    });
  }

  if (method === 'initialize') {
    const requested = params.protocolVersion;
    return respond(
      id,
      {
        result: {
          protocolVersion:
            typeof requested === 'string' && LEGACY_VERSIONS.includes(requested)
              ? requested
              : LEGACY_VERSIONS[0],
          capabilities: { tools: {} },
          serverInfo: SERVER_INFO,
          instructions: INSTRUCTIONS,
        },
      },
      false
    );
  }
  if (method === 'ping') return respond(id, { result: {} }, false);
  if (method === 'tools/list') return respond(id, listTools(), false);
  if (method === 'tools/call') {
    const problem = checkToolCall(params);
    if (problem) return failure(200, id, INVALID_PARAMS, problem);
    return respond(id, await runTool(params, deps), false);
  }
  return failure(200, id, METHOD_NOT_FOUND, 'Method not found');
}

async function handlePost(request: Request, deps: ServerDeps): Promise<Response> {
  if (!(request.headers.get('content-type') ?? '').toLowerCase().includes('application/json')) {
    return failure(415, null, INVALID_REQUEST, 'Content-Type must be application/json.');
  }
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
    return failure(413, null, INVALID_REQUEST, 'Request body too large.');
  }

  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    return failure(413, null, INVALID_REQUEST, 'Request body too large.');
  }

  let message: unknown;
  try {
    message = JSON.parse(text);
  } catch {
    return failure(400, null, PARSE_ERROR, 'Parse error: the body is not valid JSON.');
  }
  if (Array.isArray(message)) {
    return failure(400, null, INVALID_REQUEST, 'Batches are not supported: one request per POST.');
  }
  if (!isObject(message) || message.jsonrpc !== '2.0') {
    return failure(400, null, INVALID_REQUEST, 'Invalid request: expected a JSON-RPC 2.0 object.');
  }

  // A notification, or a response to something this server never asks: accepted, no body.
  if (message.id === undefined || message.id === null) {
    if (typeof message.method !== 'string' && !('result' in message) && !('error' in message)) {
      return failure(400, null, INVALID_REQUEST, 'Invalid request: «method» is required.');
    }
    return new Response(null, { status: 202, headers: BASE_HEADERS });
  }
  if (typeof message.id !== 'string' && typeof message.id !== 'number') {
    return failure(400, null, INVALID_REQUEST, 'Invalid request: «id» must be text or a number.');
  }
  const id = message.id;
  if (typeof message.method !== 'string') {
    return failure(400, id, INVALID_REQUEST, 'Invalid request: «method» is required.');
  }
  if (message.params !== undefined && !isObject(message.params)) {
    return failure(400, id, INVALID_PARAMS, 'Invalid params: expected an object.');
  }
  const method = message.method;
  const params = message.params ?? {};
  const meta = isObject(params._meta) ? params._meta : {};

  const modern =
    method === 'server/discover' ||
    meta[META_VERSION] !== undefined ||
    request.headers.get('mcp-protocol-version') === MODERN_VERSION;

  return modern
    ? handleModern(request, id, method, params, deps)
    : handleLegacy(request, id, method, params, deps);
}

export async function handleMcpRequest(request: Request, deps: ServerDeps): Promise<Response> {
  try {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: { ...BASE_HEADERS, 'Access-Control-Max-Age': '86400' },
      });
    }
    if (request.method === 'POST') return await handlePost(request, deps);

    // There is no stream to open. A person who opens the address in a browser gets a few
    // lines on what it is; a client that asks for a stream is told there is none.
    const wantsStream = (request.headers.get('accept') ?? '').includes('text/event-stream');
    if ((request.method === 'GET' || request.method === 'HEAD') && !wantsStream) {
      return new Response(request.method === 'HEAD' ? null : explanation(), {
        status: 200,
        headers: {
          ...BASE_HEADERS,
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }
    return new Response(null, {
      status: 405,
      headers: { ...BASE_HEADERS, Allow: 'GET, POST, OPTIONS', 'Cache-Control': 'no-store' },
    });
  } catch {
    return failure(500, null, INTERNAL_ERROR, 'Internal error');
  }
}
