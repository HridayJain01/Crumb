// Every /api/* request is rewritten here (vercel.json). The API itself is apps/api,
// bundled to apps/api/dist by `pnpm build`.
export { GET, POST, DELETE } from '../apps/api/dist/vercel.js';
