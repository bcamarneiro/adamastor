import type { InputSchema } from './catalog.js';

export type Arguments = Record<string, string | number>;

export type Validation = { ok: true; value: Arguments } | { ok: false; errors: string[] };

/** Line breaks, tabs and the other control characters have no place in a search or an identifier. */
function hasControlCharacter(text: string): boolean {
  for (const character of text) {
    const code = character.charCodeAt(0);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

/**
 * Checks the arguments of a call against the schema the tool publishes, and nothing else:
 * an argument the schema does not name is refused, not ignored. Texts come back trimmed and
 * numbers left out come back with their default.
 */
export function validateArguments(schema: InputSchema, input: unknown): Validation {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, errors: ['Os argumentos têm de ser um objeto.'] };
  }

  const given = input as Record<string, unknown>;
  const errors: string[] = [];
  const value: Arguments = {};

  for (const name of Object.keys(given)) {
    if (!Object.keys(schema.properties).includes(name))
      errors.push(`«${name}»: argumento desconhecido.`);
  }

  for (const [name, rule] of Object.entries(schema.properties)) {
    const raw = given[name];

    if (raw === undefined || raw === null) {
      if (schema.required?.includes(name)) errors.push(`«${name}»: é obrigatório.`);
      else if (rule.type === 'integer' && rule.default !== undefined) value[name] = rule.default;
      continue;
    }

    if (rule.type === 'integer') {
      if (typeof raw !== 'number' || !Number.isInteger(raw)) {
        errors.push(`«${name}»: tem de ser um número inteiro.`);
      } else if (raw < rule.minimum || raw > rule.maximum) {
        errors.push(`«${name}»: tem de estar entre ${rule.minimum} e ${rule.maximum}.`);
      } else {
        value[name] = raw;
      }
      continue;
    }

    if (typeof raw !== 'string') {
      errors.push(`«${name}»: tem de ser texto.`);
      continue;
    }
    const text = raw.trim();
    if (hasControlCharacter(text)) {
      errors.push(`«${name}»: tem caracteres que não são aceites.`);
    } else if (text.length > rule.maxLength) {
      errors.push(`«${name}»: no máximo ${rule.maxLength} caracteres.`);
    } else if (text.length < (rule.minLength ?? 1)) {
      errors.push(`«${name}»: pelo menos ${rule.minLength ?? 1} caracteres.`);
    } else if (rule.enum && !rule.enum.includes(text)) {
      errors.push(`«${name}»: tem de ser um de ${rule.enum.map((v) => `«${v}»`).join(', ')}.`);
    } else if (rule.pattern && !new RegExp(rule.pattern).test(text)) {
      errors.push(`«${name}»: não está no formato esperado.`);
    } else {
      value[name] = text;
    }
  }

  return errors.length > 0 ? { ok: false, errors } : { ok: true, value };
}

/** A real day of the calendar, not just four digits, two and two. */
export function isCalendarDate(text: string): boolean {
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}
