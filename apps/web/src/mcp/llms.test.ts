import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MCP_URL, SITE_URL, TOOLS } from './catalog';

const text = readFileSync(resolve(__dirname, '../../public/llms.txt'), 'utf8');
const app = readFileSync(resolve(__dirname, '../App.tsx'), 'utf8');
const lines = text.split('\n');

describe('public/llms.txt', () => {
  it('follows the order of the llms.txt format', () => {
    expect(lines[0]).toBe("# Debaixo d'olho");
    expect(lines.filter((line) => line.startsWith('# '))).toHaveLength(1);
    expect(lines[2].startsWith('> ')).toBe(true);
    expect(lines[4]).toBe(`Base URL: ${SITE_URL}/`);

    // Detail comes before the first H2; after it there are only sections with lists of links.
    const firstSection = lines.findIndex((line) => line.startsWith('## '));
    expect(lines.findIndex((line) => line.startsWith('### '))).toBeLessThan(firstSection);
    for (const line of lines.slice(firstSection)) {
      expect(
        line === '' || line.startsWith('## ') || /^- \[[^\]]+\]\(https:\/\/[^)]+\): /.test(line)
      ).toBe(true);
    }
  });

  it('names the endpoint and every tool it serves', () => {
    expect(text).toContain(MCP_URL);
    const named = [...text.matchAll(/^- `([a-z_]+)`:/gm)].map((match) => match[1]);
    expect(named).toEqual(TOOLS.map((tool) => tool.name));
  });

  it('states the rules, in Portuguese first and then in English', () => {
    expect(text).toContain('nunca atribuas um voto a um deputado');
    expect(text).toContain('«sem dados»');
    expect(text).toContain('só as reuniões plenárias');
    expect(text.indexOf('### In English')).toBeGreaterThan(text.indexOf('### Servidor MCP'));
    expect(text).toContain('never attribute a vote to an individual');
  });

  it('links only to pages the site has', () => {
    const paths = [...text.matchAll(/\]\(https:\/\/debaixo-dolho\.vercel\.app\/([a-z-]+)\)/g)].map(
      (match) => match[1]
    );
    expect(paths.length).toBeGreaterThan(12);
    for (const path of paths) expect(app).toContain(`path="${path}"`);
  });
});
