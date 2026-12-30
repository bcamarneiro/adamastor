import { backendFromEnv } from '../src/lib/share/load.js';
import { handleSitemap } from '../src/lib/sitemap/handler.js';

/**
 * Serves the sitemap index (`/sitemap.xml`) and one sitemap file per content kind
 * (`/sitemaps/<kind>.xml`) directly from the public database tables.
 *
 * Responses are cached at the CDN so crawlers do not hammer the shared database, and
 * database failures answer 503 instead of an empty sitemap.
 */
export default {
  fetch(request: Request): Promise<Response> {
    return handleSitemap(request, backendFromEnv(process.env));
  },
};
