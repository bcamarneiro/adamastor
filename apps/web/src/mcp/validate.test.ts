import { describe, expect, it } from 'vitest';
import { TOOLS } from './catalog';
import { isCalendarDate, validateArguments } from './validate';

function schemaOf(name: string) {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) throw new Error(name);
  return tool.inputSchema;
}

describe('validateArguments', () => {
  const search = schemaOf('procurar_iniciativas');

  it('fills in the defaults and trims the text', () => {
    expect(validateArguments(search, { texto: '  habitação ' })).toEqual({
      ok: true,
      value: { texto: 'habitação', limite: 10, pagina: 1 },
    });
  });

  it('refuses an argument the schema does not name', () => {
    const result = validateArguments(search, { texto: 'saúde', ordenar: 'melhor' });
    expect(result).toEqual({ ok: false, errors: ['«ordenar»: argumento desconhecido.'] });
  });

  it.each([
    [{ limite: 31 }, '«limite»: tem de estar entre 1 e 30.'],
    [{ limite: 0 }, '«limite»: tem de estar entre 1 e 30.'],
    [{ limite: 2.5 }, '«limite»: tem de ser um número inteiro.'],
    [{ limite: '5' }, '«limite»: tem de ser um número inteiro.'],
    [{ pagina: 201 }, '«pagina»: tem de estar entre 1 e 200.'],
    [{ texto: 'a' }, '«texto»: pelo menos 2 caracteres.'],
    [{ texto: 'x'.repeat(101) }, '«texto»: no máximo 100 caracteres.'],
    [{ texto: 12 }, '«texto»: tem de ser texto.'],
    [{ texto: 'linha\nnova' }, '«texto»: tem caracteres que não são aceites.'],
  ])('refuses %j', (input, message) => {
    expect(validateArguments(search, input)).toEqual({ ok: false, errors: [message] });
  });

  it('refuses arguments that are not an object', () => {
    expect(validateArguments(search, ['saúde']).ok).toBe(false);
    expect(validateArguments(search, 'saúde').ok).toBe(false);
  });

  it('asks for what is required and checks its format', () => {
    const one = schemaOf('obter_votacao');
    expect(validateArguments(one, {})).toEqual({ ok: false, errors: ['«id»: é obrigatório.'] });
    expect(validateArguments(one, { id: '1,external_id.neq.0' }).ok).toBe(false);
    expect(validateArguments(one, { id: '700001' })).toEqual({ ok: true, value: { id: '700001' } });
    expect(validateArguments(schemaOf('obter_deputado'), { id: '700001' }).ok).toBe(false);
  });

  it('accepts only the values of an enumeration', () => {
    const schema = schemaOf('diplomas');
    expect(validateArguments(schema, { estado: 'publicado' }).ok).toBe(true);
    expect(validateArguments(schema, { estado: 'todos' }).ok).toBe(false);
  });

  it('accepts no arguments at all where the tool has none', () => {
    const schema = schemaOf('estado_dos_dados');
    expect(validateArguments(schema, {})).toEqual({ ok: true, value: {} });
    expect(validateArguments(schema, { tudo: 'sim' }).ok).toBe(false);
  });
});

describe('isCalendarDate', () => {
  it('knows a real day from a well-formed one', () => {
    expect(isCalendarDate('2026-12-30')).toBe(true);
    expect(isCalendarDate('2026-02-30')).toBe(false);
    expect(isCalendarDate('2026-13-01')).toBe(false);
  });
});
