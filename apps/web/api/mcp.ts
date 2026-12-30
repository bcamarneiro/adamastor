import { handleMcpRequest } from '../src/mcp/server.js';

/**
 * Vercel Function for `/api/mcp`. Everything it does is in `src/mcp`, where the tests are.
 * The address and the public key of the database come from the variables the site's own
 * build already uses.
 */
export default {
  fetch(request: Request): Promise<Response> {
    return handleMcpRequest(request, {
      env: process.env,
      fetch: (input, init) => fetch(input, init),
    });
  },
};
