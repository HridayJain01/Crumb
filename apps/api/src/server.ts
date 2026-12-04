import { cert, initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { createGeminiClient } from './ai/gemini';
import { createMockAiClient } from './ai/mock';
import { createOpenRouterClient, withFallback } from './ai/openrouter';
import { createFirebaseVerifier } from './auth';
import type { Deps } from './deps';
import type { Env } from './env';
import { consoleLogger } from './log';
import { createGoogleHealthProvider, createMockHealthProvider } from './providers/health';
import {
  createGoogleRoutesClient,
  createMockRoutesClient,
  createOsmRoutesClient,
} from './providers/routes';
import { createFirestoreStore } from './store';

/** Wires real services from the environment. On Cloud Run, Firebase Admin and Vertex AI use ADC;
 * elsewhere (Vercel) Firebase Admin uses FIREBASE_SERVICE_ACCOUNT. */
/** Service account JSON, pasted raw or base64-encoded. */
export function parseServiceAccount(text: string): object {
  const t = text.trim();
  return JSON.parse(t.startsWith('{') ? t : Buffer.from(t, 'base64').toString('utf8'));
}

export function createDeps(env: Env): Deps {
  const serviceAccount = env.FIREBASE_SERVICE_ACCOUNT ?? env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!getApps().length) {
    initializeApp({
      projectId: env.FIREBASE_PROJECT_ID,
      ...(serviceAccount && { credential: cert(parseServiceAccount(serviceAccount)) }),
    });
  }
  const firestore = getFirestore();
  firestore.settings({ ignoreUndefinedProperties: true });
  const log = consoleLogger;

  const openRouter = env.OPENROUTER_API_KEY
    ? createOpenRouterClient(
        {
          apiKey: env.OPENROUTER_API_KEY,
          models: env.OPENROUTER_MODELS.split(',')
            .map((m) => m.trim())
            .filter(Boolean),
          timeoutMs: env.AI_TIMEOUT_MS,
          appUrl: env.PUBLIC_APP_URL,
        },
        log,
      )
    : null;
  const ai =
    env.AI_PROVIDER === 'mock'
      ? createMockAiClient({ delayMs: 500 })
      : env.AI_PROVIDER === 'openrouter'
        ? openRouter!
        : openRouter
          ? withFallback(createGeminiClient(env, log), openRouter)
          : createGeminiClient(env, log);

  const routes = env.MOCK_EXTERNALS
    ? createMockRoutesClient()
    : env.MAPS_SERVER_KEY
      ? createGoogleRoutesClient(env.MAPS_SERVER_KEY)
      : createOsmRoutesClient();

  const health = env.MOCK_EXTERNALS
    ? createMockHealthProvider()
    : env.GOOGLE_HEALTH_CLIENT_ID && env.GOOGLE_HEALTH_CLIENT_SECRET
      ? createGoogleHealthProvider({
          clientId: env.GOOGLE_HEALTH_CLIENT_ID,
          clientSecret: env.GOOGLE_HEALTH_CLIENT_SECRET,
          redirectUri: `${env.PUBLIC_APP_URL}/api/integrations/google-health/callback`,
        })
      : null;

  return {
    env,
    auth: createFirebaseVerifier(getAuth()),
    store: createFirestoreStore(firestore),
    ai,
    routes,
    health,
    log,
    now: () => new Date(),
  };
}
