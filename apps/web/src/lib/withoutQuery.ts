/**
 * What readers search for, and the date of their last visit, live in the address of the page.
 * The measuring and error tools only need to know which page it was.
 */
export function withoutQuery(text: string): string {
  return text.replace(/((?:https?:\/)?\/[^\s"'<>?#]*)[?#][^\s"'<>]*/g, '$1');
}

const QUERY_KEYS = new Set([
  'query_string',
  'http.query',
  'http.fragment',
  'url.query',
  'url.fragment',
]);

/** A copy of `value` with no query in any of its texts. Depth is bounded: reports can be cyclic. */
export function scrub<T>(value: T, depth = 10): T {
  if (typeof value === 'string') return withoutQuery(value) as T;
  if (Array.isArray(value)) {
    return (depth > 0 ? value.map((item) => scrub(item, depth - 1)) : []) as T;
  }
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    if (depth === 0) return {} as T;
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !QUERY_KEYS.has(key))
        .map(([key, item]) => [key, scrub(item, depth - 1)])
    ) as T;
  }
  return value;
}
