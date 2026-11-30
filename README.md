# Fyzio asistent

An internal web app for a physiotherapist and fitness trainer. It keeps patient records and uses an AI assistant (Google Gemini) to draft personalised rehabilitation plans, training programmes and nutrition guidelines based on each patient's age, body measurements, diagnoses, limitations and type of work.

The user interface is in Slovak. Several therapists can use it, each with their own account and their own patients, exercises and conversations; patients do not have access.

## Live demo

[fyzio-asistent.vercel.app](https://fyzio-asistent.vercel.app) – sign in with the shared demo account:

| E-mail | Password |
| --- | --- |
| `demo@example.com` | `demo-fyzio-2026` |

The demo account contains only fictional patients. Please do not enter real personal data. The AI assistant runs on a free Gemini quota, so it may be temporarily unavailable.

## Features

- **Accounts**: registration with an invite code (`REGISTRATION_CODE`), login with e-mail and password. Every query is scoped to the signed-in user, so therapists never see each other's data.
- **Patients**: list with accent-insensitive search, create, edit and delete; age and BMI are calculated automatically.
- **AI assistant** next to the patient list (tabs on mobile):
  - streamed answers, stop button, quick actions (rehabilitation plan, training, meal plan, summary and risks);
  - conversation history stored per patient, with deletion;
  - automatic fallback to another Gemini model when one is overloaded or out of quota (HTTP 503/429), and then to Groq (`openai/gpt-oss-120b`) through an OpenAI-compatible client; answers from a fallback provider are labelled in the chat.
- **Plans**: save any AI answer as a plan, edit it in Markdown with a live preview, print it or save it as PDF.
- **Import and export**: patients can be imported from a CSV file (with a preview and per-row errors, duplicates are skipped) and every therapist can export their patients as CSV or all of their data as JSON.
- **Exercise library**: manage exercises manually, attach a link or upload your own video (MP4, WebM or MOV up to 200 MB, stored privately in Vercel Blob and visible only to its owner), or extract them from a saved plan. Gemini returns structured JSON and the therapist picks which exercises to keep. Duplicates are detected regardless of case, diacritics or parenthesised names. The assistant prefers library exercises in new plans.

## Privacy by design

Health data is a special category under GDPR, so the app minimises what leaves the database:

- The AI only receives an **anonymised profile**: no name, no ID, no contact details. A unit test enforces this.
- Free-text fields (notes, chat messages) are sent as written, so the UI reminds the therapist not to enter names.
- Database (Neon Postgres) and serverless functions run in the EU (Frankfurt).
- The optional Groq fallback processes the same anonymised prompts outside the EU; leave `GROQ_API_KEY` empty to disable it.
- The AI only proposes; every plan is reviewed by the therapist. The app is not a medical device and does not make diagnoses.

## Tech stack

- Next.js 16 (App Router, Cache Components, Server Actions, Proxy), React 19, TypeScript
- Tailwind CSS 4
- Neon serverless Postgres (`@neondatabase/serverless`)
- Google Gemini API (streaming SSE and JSON-schema output), Groq as an OpenAI-compatible fallback
- zod for validation, Vitest for unit tests
- Authentication: per-user scrypt-hashed passwords and an HMAC-signed, HTTP-only session cookie carrying the user id

## Getting started

Requirements: Node.js 22, a Neon database, a Gemini API key.

```bash
npm install
cp .env.example .env.local     # fill in DATABASE_URL, SESSION_SECRET, REGISTRATION_CODE and GEMINI_API_KEY
npm run db:migrate             # creates the tables
npm run dev                    # http://localhost:3000, then create an account at /registracia
```

### Environment variables

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | Neon Postgres connection string |
| `REGISTRATION_CODE` | Secret code required to create an account; share it only with invited therapists |
| `SESSION_SECRET` | Random secret for signing the session cookie (min. 32 characters) |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob (private store) token for uploaded exercise videos |
| `GEMINI_API_KEY` | Google AI Studio API key |
| `GEMINI_MODEL` | Preferred model, defaults to `gemini-2.5-flash` |
| `GROQ_API_KEY` | Optional. Groq API key used as a fallback when all Gemini models fail |
| `GROQ_MODEL` | Optional. Groq model, defaults to `openai/gpt-oss-120b` |

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | Route type generation and TypeScript check |
| `npm test` | Unit tests |
| `npm run db:migrate` | Apply `db/schema.sql` |
| `npm run set-password -- <e-mail>` | Reset the password of an existing account |
| `npm run db:dump` | Write a JSON dump of the whole database to `backups/` (contains health data) |
| `npm run db:restore -- <file>` | Restore a dump into an empty database, see [docs/DATABASE.md](docs/DATABASE.md) |
| `npm run claim-data -- <e-mail>` | One-off: assign data created before accounts existed to this account and make ownership mandatory |

## Project structure

```
db/schema.sql              database schema
scripts/                   migration, password reset and data ownership tools
src/proxy.ts               redirects unauthenticated requests
src/app/(app)/             authenticated pages: patients, plans, exercises, AI assistant
src/app/api/chat/          streaming chat endpoint
src/lib/ai/                prompts, anonymised patient context, exercise extraction
src/lib/server/            data access layer, auth, AI clients (Gemini, OpenAI-compatible) and fallback
```
