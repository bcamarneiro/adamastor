import { ImageResponse } from '@vercel/og';
import { buildCard } from '../src/lib/share/card.js';
import { CACHE_FALLBACK, CACHE_FOUND, loadCard } from '../src/lib/share/handler.js';
import { OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH } from '../src/lib/share/html.js';
import { backendFromEnv } from '../src/lib/share/load.js';
import { DEFAULT_OG_IMAGE } from '../src/lib/share/site.js';

/**
 * The image of a page's link preview: its title and facts as text, 1200 × 630.
 * `vercel.json` rewrites `/og/<page path>` here with `?path=`. A page without a
 * preview of its own, or one that cannot be read, gets the site's generic image.
 */

function genericImage(): Response {
  return new Response(null, {
    status: 302,
    headers: {
      Location: DEFAULT_OG_IMAGE,
      'Cache-Control': CACHE_FALLBACK,
    },
  });
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    try {
      const card = await loadCard(request, backendFromEnv(process.env));
      if (!card) return genericImage();

      const image = new ImageResponse(buildCard(card.preview, card.dataDate) as never, {
        width: OG_IMAGE_WIDTH,
        height: OG_IMAGE_HEIGHT,
      });
      // The picture is drawn while the body is read: read it here, so a failure
      // becomes the generic image instead of a broken one. The headers are written
      // here too: the library's own would keep the picture for a year.
      const body = await image.arrayBuffer();
      return new Response(body, {
        status: 200,
        headers: { 'Content-Type': 'image/png', 'Cache-Control': CACHE_FOUND },
      });
    } catch {
      return genericImage();
    }
  },
};
