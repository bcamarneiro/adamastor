import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The files in `api/` run on Node as separate modules, not as a bundle. Node wants the
 * file extension on every relative import and knows nothing of the `@/` alias, while
 * Vite and Vitest accept both: without this test the mistake only shows in production.
 */
function brokenImports(file: string, seen = new Set<string>()): string[] {
  if (seen.has(file)) return [];
  seen.add(file);
  const source = readFileSync(file, 'utf8');
  const broken: string[] = [];
  for (const [statement, target] of source.matchAll(
    /(?:^|\n)(?:import|export)\s[^;]*?from\s+'([^']+)'/g
  )) {
    if (/^\s*(?:import|export)\s+type\s/.test(statement)) continue;
    if (target.startsWith('@/') || target === 'shared') {
      broken.push(`${path.relative(process.cwd(), file)} → ${target}`);
    } else if (target.startsWith('.')) {
      const resolved = path.resolve(path.dirname(file), target.replace(/\.js$/, '.ts'));
      if (!target.endsWith('.js') || !existsSync(resolved)) {
        broken.push(`${path.relative(process.cwd(), file)} → ${target}`);
      } else {
        broken.push(...brokenImports(resolved, seen));
      }
    }
  }
  return broken;
}

describe('functions in api/', () => {
  const folder = path.resolve(process.cwd(), 'api');

  it.each(readdirSync(folder).filter((name) => name.endsWith('.ts')))(
    '%s only imports what Node can resolve',
    (name) => {
      expect(brokenImports(path.join(folder, name))).toEqual([]);
    }
  );
});
