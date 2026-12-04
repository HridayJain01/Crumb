import { handle } from 'hono/vercel';
import { createApp } from './app';
import { loadEnv } from './env';
import { createDeps } from './server';

/* Vercel Function entry (see /api/index.js and vercel.json): same app as on Cloud Run. */
const app = createApp(createDeps(loadEnv()));
export const GET = handle(app);
export const POST = handle(app);
export const DELETE = handle(app);
