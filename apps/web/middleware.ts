import { identifyAgent, scheduleAgentVisit } from './src/lib/agentVisits.js';

type MiddlewareContext = { waitUntil: (promise: Promise<unknown>) => void };

export default function middleware(request: Request, context: MiddlewareContext): undefined {
  const agent = identifyAgent(request.headers.get('user-agent'));
  scheduleAgentVisit(
    context,
    process.env.VITE_POSTHOG_KEY,
    process.env.VERCEL_ENV,
    agent,
    new URL(request.url)
  );
}

export const config = {
  matcher: [
    '/((?!(?:assets|ingest)(?:/|$)|.*\\.(?:avif|gif|jpe?g|png|svg|webp|ico|woff2?|ttf|otf|eot)$).*)',
  ],
};
