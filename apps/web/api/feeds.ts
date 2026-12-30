import { handleFeedRequest } from '../src/lib/feeds/handler.js';

/**
 * Vercel Function for `/feeds/*` (Atom 1.0 feeds and `/feeds/index.json`).
 * Everything it does lives in `src/lib/feeds`, where the tests are.
 * Uses only the site's public database URL and anon key.
 */
export default {
  fetch(request: Request): Promise<Response> {
    return handleFeedRequest(request, {
      env: process.env,
      fetch: (input, init) => fetch(input, init),
    });
  },
};
