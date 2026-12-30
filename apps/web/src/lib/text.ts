/** Text as the searches compare it: no accents, no capitals. «Évora» and «evora» are the same. */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Every word of the query is somewhere in the text, in any order. */
export function matchesQuery(text: string, query: string): boolean {
  const haystack = fold(text);
  return fold(query)
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

const ACCENTED: Record<string, string> = {
  a: '[aáàâã]',
  c: '[cç]',
  e: '[eéèê]',
  i: '[ií]',
  o: '[oóòôõ]',
  u: '[uúü]',
};

/**
 * A Postgres regular expression that finds the query whether or not it was typed with
 * accents. The text is searched in the database, which has no accent-free copy of it.
 */
export function accentInsensitivePattern(query: string): string {
  return fold(query)
    .replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')
    .replace(/[aceiou]/g, (letter) => ACCENTED[letter])
    .replace(/\s+/g, ' +');
}

/**
 * Wraps a value in double quotes for PostgREST `.or(...)` filter expressions so
 * commas, parentheses, and dots inside the value are parsed literally.
 */
export function postgrestQuote(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}
