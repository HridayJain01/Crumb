# Crumb — your easy health journal

Snap, say or type what you ate. Crumb turns it into an itemised meal with **honest
estimates** (ranges and a confidence label, never fake precision), adds your steps and
workouts, and suggests **one or two useful next steps**: a protein-rich snack, a walking
loop near you, a short home workout. No guilt, no food-search drudgery.

Built for the Google AI / Cloud Builder Hackathon as an installable PWA on Google's
**free tiers**: Firebase, Cloud Run, Firestore, Gemini on Vertex AI (trial credits) and
Google Maps.

**Design rule:** the AI _interprets_ (what is on the plate, how much); deterministic,
tested code _calculates_ everything (nutrition, ranges, targets, energy, insights). The app
keeps working when the AI doesn't — offline or out of quota it switches to an on-device
parser ("basic mode").

## Features

|                        |                                                                                                                                                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Log in seconds**     | One sentence ("2 rotis, dal and a glass of milk"), a photo or your voice → review sheet → one tap. Several meals in one sentence are split automatically.                                                                                        |
| **One-tap repeats**    | Foods you log often and "Your usual breakfast" (offered after the same meal 3 times in 2 weeks) log instantly, with undo.                                                                                                                        |
| **Your own names**     | Rename any item on the review sheet (or when editing a meal); it joins your foods under that name — in search, one tap and the AI's hints — with the same estimate.                                                                              |
| **Shared food list**   | Foods missing from the built-in list are learned from everyone's logs: a generic name and per-100 g numbers, added to everyone's list as soon as someone logs it. Personal names never leave your phone. See [docs/privacy.md](docs/privacy.md). |
| **Log any day**        | Go back to a past day (up to 90 days) and add meals, steps or workouts for it.                                                                                                                                                                   |
| **Honest numbers**     | Per-item ranges and High/Medium/Low confidence, editable with steppers; totals are plain sums. See [docs/estimation.md](docs/estimation.md).                                                                                                     |
| **Activity & energy**  | Steps and workouts (manual first; Google Health sync optional), net "extra" calories, and an approximate energy picture for the day.                                                                                                             |
| **Next steps**         | Goal- and diet-aware nudges (veg, vegan, Jain, eggetarian, allergies), worded by Gemini, chosen by rules.                                                                                                                                        |
| **Move more**          | Walking loops from where you are (Routes API, shown in Google Maps) sized for minutes or calories, plus 10–30 min home workouts.                                                                                                                 |
| **Habits**             | Weekly weigh-ins (trend on Insights; targets follow), a one-tap water count and home recipes ("Mom's dal": whole pot ÷ servings, then log by name).                                                                                              |
| **Insights**           | Weekly averages from complete days, charts that each answer one question, streaks and gentle patterns with data-sufficiency labels.                                                                                                              |
| **Private by default** | Photos are never stored, location is never stored, guest mode, export and delete-everything. See [docs/privacy.md](docs/privacy.md).                                                                                                             |

## Architecture (all free tier)

Deployed today on Vercel + Firebase (see below); the diagram shows the original
Google Cloud layout, which still works via `scripts/deploy-*.sh`.

```
PWA (React 19 + Vite + Tailwind, installable, offline)
 ├─ Firebase Auth (Google or guest)            free
 ├─ Firestore + offline cache                  free tier (asia-south1)
 ├─ @crumb/core in the browser: all the maths  works offline
 └─ /api/* ─► Firebase Hosting (CDN) ─► Cloud Run "crumb-api" (Hono, scales to zero)
                                        ├─ Gemini on Vertex AI (service account, no key)
                                        ├─ Routes API (10k free calls/month)
                                        └─ Google Health API (optional, read-only)
```

Why each service and its free allowance: [docs/PLAN.md](docs/PLAN.md). Expected
infrastructure cost is **$0**; Gemini runs from the $300 trial credits at a fraction of a
cent per meal, behind per-user and global daily caps.

```
apps/web        PWA (screens in src/features/*, Firestore hooks in src/data)
apps/api        Cloud Run service: AI interpretation, insights, walk loops, Google Health, account deletion
packages/core   pure TypeScript shared by both: schemas, food table, nutrition, targets, energy, rules, offline parser
tests/rules     Firestore security rules tests      tests/e2e   Playwright journeys + axe accessibility
scripts         setup-gcp.sh, deploy-*.sh, seed-demo.ts, ai-eval.ts, foods-lookup.ts
```

## Run it locally (no cloud account needed)

Requirements: Node 22+, pnpm 10 (`corepack enable`), Java 21+ (for the Firebase emulators).

```bash
pnpm install
pnpm dev          # Firebase emulators + API (mock AI) + web on http://localhost:5173
```

Everything runs against the Firebase Emulator Suite with a rule-based stand-in for Gemini,
so it costs nothing and needs no keys. Open the app, tap **Try it first**, fill in the
one-screen profile and log a meal.

Want three weeks of history to explore insights? `pnpm seed:demo`, then **Sample account
(local emulators only)** on the welcome screen. The history is generated and labelled
"Sample history".

### Use the real Gemini model locally

Create `apps/api/.env` (see `apps/api/.env.example`):

```bash
MOCK_EXTERNALS=false
AI_PROVIDER=gemini-api        # free AI Studio key — use synthetic data only
GEMINI_API_KEY=...
# or: AI_PROVIDER=vertex + VERTEX_PROJECT=<project> with `gcloud auth application-default login`
```

Model IDs are configuration (`AI_MODEL_TEXT`, `AI_MODEL_VISION`, `AI_FALLBACK_MODELS`);
check the current ones in Vertex AI Model Garden or AI Studio.

## Test

```bash
pnpm typecheck && pnpm lint && pnpm test   # core engines, AI output validation, API, web
pnpm test:rules                            # Firestore security rules (emulator)
pnpm test:e2e                              # Playwright: PRD demo journey, offline, photo, delete, axe audit
pnpm ai:eval                               # real model vs 42 labelled meals (recall, precision, grams)
pnpm ai:eval --mock                        # same harness, offline parser, free
```

CI (`.github/workflows/ci.yml`) runs all of these except the paid model eval.

## Deploy for free (Firebase + Vercel)

Everything below is on free plans and needs **no credit card**: Firebase **Spark** (Auth +
Firestore), **Vercel Hobby** (web app + `/api` as a Vercel Function), a **Gemini** key from
Google AI Studio, and optionally an **OpenRouter** key as a backup AI.

1. **Firebase** ([console.firebase.google.com](https://console.firebase.google.com)) → Add project
   (keep the free Spark plan).
   - Build → **Authentication** → enable **Google** and **Anonymous**.
   - Build → **Firestore Database** → Create database (production mode, region `asia-south1`).
   - Project settings → General → **Add app → Web**; keep the config values for step 4.
   - Project settings → **Service accounts** → Generate new private key (a JSON file; keep it secret).
2. **Security rules** (one time, free):
   ```bash
   npx firebase-tools login
   npx firebase-tools deploy --only firestore:rules,firestore:indexes --project <your-project-id>
   ```
3. **AI keys**: a Gemini key from [aistudio.google.com/apikey](https://aistudio.google.com/apikey)
   and, optionally, an OpenRouter key from [openrouter.ai/keys](https://openrouter.ai/keys).
   Gemini reads photos and voice notes; if it is busy or out of free quota, OpenRouter's free
   models take over (text and photos), and if both are down the app switches to its
   on-device parser.
4. **Vercel** ([vercel.com/new](https://vercel.com/new)) → import the GitHub repo, keep the
   defaults (`vercel.json` sets the build), and add these **Environment Variables**:

   | Name                        | Value                                                 |
   | --------------------------- | ----------------------------------------------------- |
   | `VITE_FIREBASE_API_KEY`     | from the web app config                               |
   | `VITE_FIREBASE_AUTH_DOMAIN` | `<your-project-id>.firebaseapp.com`                   |
   | `VITE_FIREBASE_PROJECT_ID`  | `<your-project-id>`                                   |
   | `VITE_FIREBASE_APP_ID`      | from the web app config                               |
   | `FIREBASE_PROJECT_ID`       | `<your-project-id>`                                   |
   | `FIREBASE_SERVICE_ACCOUNT`  | the whole service-account JSON, pasted as one value   |
   | `AI_PROVIDER`               | `gemini-api` (or `openrouter` to use only OpenRouter) |
   | `GEMINI_API_KEY`            | your AI Studio key                                    |
   | `OPENROUTER_API_KEY`        | optional backup                                       |
   | `PUBLIC_APP_URL`            | `https://<your-app>.vercel.app`                       |

   Click **Deploy**.

5. Back in Firebase → Authentication → Settings → **Authorized domains** → add
   `<your-app>.vercel.app`, so "Continue with Google" works there.

Free-tier limits worth knowing: Gemini's free tier has per-minute and per-day caps (the
app also caps each user at 60 AI calls/day) and Google may use free-tier prompts to improve
its products, so demo with your own meals, not other people's health data. Model IDs are
configuration (`AI_MODEL_TEXT`, `AI_MODEL_VISION`, `AI_FALLBACK_MODELS`, `OPENROUTER_MODELS`).

## Notes and limits

- Estimates are approximate and **not medical advice**. Targets never come from the AI.
- Fast first load: ~135 KB of gzipped JavaScript for the first screen; Lighthouse (mobile)
  Performance 97, Accessibility 100, Best Practices 100, SEO 100 on a production build.
- The bundled food table (~190 foods, Indian home cooking first) is curated; add foods with
  `pnpm foods:lookup "<name>"` (USDA FoodData Central, public domain).
- Health Connect and Apple Health have no web APIs, so a PWA can't read them; manual steps
  are the default and Google Health is the cloud option.
- Plan, decisions and verified platform facts: [docs/PLAN.md](docs/PLAN.md).

Food data: USDA FoodData Central (CC0) and typical home-style values for Indian dishes.
