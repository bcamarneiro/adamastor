import { injectHead } from './html.js';
import { loadDataDate, loadPreview, type ShareBackend } from './load.js';
import type { SharePreview } from './previews.js';
import { matchShareRoute, type ShareRoute } from './routes.js';
import { BASE_URL } from './site.js';

/** A page that was found: an hour at the CDN, then served stale while it is fetched again. */
export const CACHE_FOUND = 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400';
/** A page that was not found or could not be read: asked again soon. */
export const CACHE_FALLBACK = 'public, max-age=0, s-maxage=60, stale-while-revalidate=600';

function urlHost(request: Request): string {
  try {
    return new URL(request.url).host;
  } catch {
    return '';
  }
}

/**
 * Where the images of this answer are fetched from: the deployment that answered,
 * when it is one of the project's own hosts, and the public site otherwise. A host
 * header is written by whoever sends the request, so it is not copied blindly.
 */
export function imageOrigin(request: Request): string {
  const named =
    request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? urlHost(request);
  const host = named.split(',')[0].trim().toLowerCase();
  if (/^[a-z0-9-]+\.vercel\.app$/.test(host)) return `https://${host}`;
  if (/^(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(host)) return `http://${host}`;
  return BASE_URL;
}

/**
 * The path the visitor asked for. The rewrite passes it on as `?path=`; without
 * it, the address of the request itself is used (`/og/<page path>` for an image).
 */
export function requestedRoute(request: Request): ShareRoute | null {
  const url = new URL(request.url);
  const explicit = url.searchParams.get('path');
  if (explicit !== null) return matchShareRoute(explicit);
  return matchShareRoute(url.pathname.replace(/^\/og(?=\/)/, ''));
}

export interface ShareDeps {
  backend: ShareBackend;
  /** The built index.html. Throws when it cannot be read. */
  loadShell: (request: Request) => Promise<string>;
}

const UNAVAILABLE = `<!DOCTYPE html>
<html lang="pt-PT">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex" />
    <title>Debaixo d&#39;olho</title>
  </head>
  <body>
    <p>Não foi possível carregar a página. <a href="/">Volta ao início</a> ou tenta de novo daqui a pouco.</p>
  </body>
</html>
`;

/**
 * The app's index.html with the head tags of the page that was asked for.
 *
 * An address without a preview of its own, an identifier that is not in the
 * database and a lookup that fails all get the untouched index.html, with 200:
 * the app then shows what it would have shown anyway.
 */
export async function handleShare(request: Request, deps: ShareDeps): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }

  let shell: string;
  try {
    shell = await deps.loadShell(request);
  } catch {
    return new Response(UNAVAILABLE, {
      status: 503,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Retry-After': '30',
      },
    });
  }

  let preview: SharePreview | null = null;
  try {
    const route = requestedRoute(request);
    preview = route ? await loadPreview(route, deps.backend) : null;
  } catch {
    preview = null;
  }

  let html = shell;
  if (preview) {
    try {
      html = injectHead(shell, preview, imageOrigin(request));
    } catch {
      preview = null;
    }
  }

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': preview ? CACHE_FOUND : CACHE_FALLBACK,
    },
  });
}

/** What the image endpoint draws, or null when the generic image should be shown. */
export async function loadCard(
  request: Request,
  backend: ShareBackend
): Promise<{ preview: SharePreview; dataDate: string | null } | null> {
  const route = requestedRoute(request);
  if (!route) return null;
  const [preview, dataDate] = await Promise.all([
    loadPreview(route, backend),
    loadDataDate(route, backend),
  ]);
  return preview ? { preview, dataDate } : null;
}
