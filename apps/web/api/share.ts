import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { handleShare } from '../src/lib/share/handler.js';
import { backendFromEnv } from '../src/lib/share/load.js';

/**
 * Serves the app's index.html with the title, sentence and image of the page asked for,
 * so a link pasted in a chat or read by a search engine shows that page and not the
 * generic card. `vercel.json` rewrites the public page addresses here with `?path=`.
 *
 * People and crawlers get the same document: only the head tags differ from the
 * static index.html, and the app starts from the same root element and scripts.
 */

let shell: Promise<string> | undefined;

/**
 * The built index.html: from the function's own files (`includeFiles` in vercel.json),
 * or else fetched from this deployment, where it is a static file. A visitor's cookie
 * goes along, because a protected preview deployment asks for it.
 */
async function readShell(request: Request): Promise<string> {
  try {
    // The root of the project in a deployed function.
    return await readFile(path.join(process.cwd(), 'dist', 'index.html'), 'utf8');
  } catch {
    const origin = new URL(request.url).origin;
    const cookie = request.headers.get('cookie');
    const response = await fetch(`${origin}/index.html`, {
      headers: cookie ? { cookie } : undefined,
      signal: AbortSignal.timeout(4000),
    });
    const html = await response.text();
    if (!response.ok || !html.includes('id="root"')) {
      throw new Error(`index.html not available (${response.status})`);
    }
    return html;
  }
}

function loadShell(request: Request): Promise<string> {
  if (!shell) {
    const reading = readShell(request);
    shell = reading;
    // A failure is not kept: the next request tries again.
    reading.catch(() => {
      if (shell === reading) shell = undefined;
    });
  }
  return shell;
}

export default {
  fetch(request: Request): Promise<Response> {
    return handleShare(request, { backend: backendFromEnv(process.env), loadShell });
  },
};
