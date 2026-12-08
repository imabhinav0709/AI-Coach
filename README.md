# SpeakUp speaking studio

SpeakUp opens with Just a Minute (JAM) speaking practice. The default session gives a guest 30 seconds to prepare and one minute to speak. Choose a topic, record, listen back, then send the take for coaching. On a retry, preparation brings back an exact phrase and the practice task from the first report. Accounts save history across devices.

## Run locally on Windows

The home screen shows today’s speaking prompt, its difficulty and the default speaking time. **Start a practice** opens setup with that prompt selected. In a completed report, **You said** and **Try this instead** appear side by side on desktop and in reading order on a phone.

Run these commands from the repository root with Node 24 and Python 3.14. The frontend uses Next.js and TypeScript. The API and worker use FastAPI and SQLAlchemy.

```powershell
npm.cmd ci
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Set the speech and coaching credentials in the local .env file. Keep this file private. Start the API first, then the worker and frontend in separate terminals.

```powershell
.\.venv\Scripts\python.exe -m uvicorn api.main:app --host 127.0.0.1 --port 8000
```

```powershell
.\.venv\Scripts\python.exe -m api.worker
```

```powershell
npm.cmd run dev
```

Open [the studio](http://localhost:3000) and [the versioned API explorer](http://127.0.0.1:8000/docs). Production frontend builds use `npm.cmd run build` followed by `npm.cmd start`. Supply API_ORIGIN at build time for a different backend. Mobile microphones require HTTPS when connecting over the network. Localhost works for desktop development.

## Configuration and data

- **Speech and coaching.** The default adapters use Groq Whisper Large V3 Turbo for transcription and GPT-OSS 20B for schema-constrained coaching. One backend GROQ_API_KEY configures both. Per-stage URL, model and API-key overrides support independent OpenAI-compatible providers. GROQ_API_KEY is used only for api.groq.com. For providers that support JSON objects only, set COACH_RESPONSE_FORMAT=json_object. The same Pydantic and evidence checks apply.
- **Database.** The local default is SQLite at var/studio.db. For PostgreSQL use DATABASE_URL in the form `postgresql+psycopg://USER:PASSWORD@HOST/DATABASE`. The API initializes the baseline schema at startup. Start the worker after database initialization. API and worker must share configuration.
- **Storage.** Local recordings are private files below PRIVATE_AUDIO_DIR, outside the frontend public directory. For managed storage, configure STORAGE_URL with a Supabase project origin, STORAGE_BUCKET with an existing private bucket, and STORAGE_SERVICE_KEY with its server-only service credential. Use encrypted managed storage, HTTPS and COOKIE_SECURE=true in production. The API temporarily stages uploads on disk.
- **Identity.** Guest sessions last 24 hours. Registration upgrades the guest identity. Signing in to an existing account transfers the current guest's attempts. Passwords use salted scrypt. Session cookies are HTTP-only, SameSite Strict and contain random tokens. Stored session tokens are hashed.
- **Retention.** Recording stays on the device until the learner chooses Send for feedback. By default a successful analysis removes raw audio. Failed unsaved audio expires within 24 hours plus the worker sweep interval. Opted-in recordings remain until deletion or guest expiry. The worker performs expiry and deletion retries. Account deletion covers attempts, reports, sessions and associated audio. Pilot recordings are never enrolled for research by this application. External provider retention depends on the configured provider agreement.
- **Measurement.** WPM uses transcript words and full recording duration for takes of five seconds or longer. Filler counts reflect the hesitations the recognizer preserves. Quiet intervals are estimates from audio energy, excluding leading and trailing silence. Each report stores rubric and prompt versions. Retry comparison checks for the prior suggested wording and exposes uncertainty when the wording differs.
- **Operations.** The database is also the job queue. Claims and lease checks guard against duplicate worker results. Interrupted jobs become eligible again after ten minutes. Keep a worker running during use. Run `.\.venv\Scripts\python.exe -m api.pilot` for aggregate retained-history metrics. Guest expiry and deletion limit cohort coverage. Optional price settings in .env.example enable a successful-take cost estimate when the provider supplies token usage. Provider invoices also include retries and failed calls.

## Verify

```powershell
npm.cmd test
npm.cmd run build
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\node_modules\.bin\playwright.cmd test
```

The Playwright suite starts an isolated Next.js server, API, worker and loopback provider fixtures on ports 3101, 8101 and 8102. It uses installed Chrome and a synthetic microphone. Tests create temporary data, make no paid model calls and exercise the same recording and upload code as a learner. The test backend is for local tests only.

For live acceptance, use configured providers and a consented recording. Check whether the transcript preserves the learner's words, whether quotations match and whether the coach's suggestions preserve meaning. Repeat on physical mobile browsers and review the pilot sample with a human coach. Track results and open validation items in [the development log](DEVELOPMENT_LOG.md). The [blueprint](AI_Communication_Coach_Codex_Blueprint.md) and [implementation plan](IMPLEMENTATION_PLAN.md) define scope.


For WebKit compatibility checks on Windows, set PLAYWRIGHT_BROWSERS_PATH to a local directory, run Playwright's install webkit command, set STUDIO_BROWSER to webkit and run the browser suite. This build exercises setup, interruption recovery, account management and the unsupported-recording message. It lacks the browser media APIs for a recording test. Remove STUDIO_BROWSER from the environment to run the full Chrome suite again.

The API applies ordered SQL migrations from api/migrations and records the applied versions. To repeat the database integration suite on PostgreSQL, set STUDIO_TEST_DATABASE_URL to a dedicated disposable database. Tests create and modify records in that database.


## Enable real feedback with a free Groq project

1. Sign in to GroqCloud and create a project API key. The free plan has model-specific rate and usage limits. [Create a key](https://console.groq.com/keys) ? [Check current limits](https://console.groq.com/docs/rate-limits)
2. In the repository root, copy .env.example to .env if it does not exist. Put the key in GROQ_API_KEY in that private file. If upgrading an existing .env, explicitly switch its STT_URL, COACH_URL, STT_MODEL, COACH_MODEL and COACH_RESPONSE_FORMAT to the values in the new example. Keep any unrelated database/storage settings.
3. Restart the API and worker. A worker startup line identifies each configured model and source. This checks configuration only. Authentication and model access are confirmed by a successful provider request.
4. Send a consented take. An existing failed take with retained audio can use **Retry analysis**. Expand **Transcript and speech details** to check the provider and model for each stage. The developer tests use an explicitly marked synthetic fixture. Provider failures never generate a replacement report.

The worker submits a mono WAV as multipart audio and sends the transcript, original topic, category, difficulty, optional proficiency, local measurements and the retry source's transcript and target correction to the coach. A missing proficiency is sent as null. Rubric jam-en-2 requires one quoted strength, two exact-phrase revisions, five quoted communication observations, an optional measurement-linked delivery observation, an exercise and a short plan. The report keeps measurements separate from coaching. Existing reports retain their original format and rubric. [Speech API](https://console.groq.com/docs/speech-to-text) ? [Structured outputs](https://console.groq.com/docs/structured-outputs)

### Diagnosing analysis errors

Read the API's attempt state and the worker terminal. The worker reports the stage, error class and a safe message. A 401 or 403 indicates a credential or access issue. For 400, 404 or 422 inspect the configured URL, model and response format. A 429 means the account hit a limit. For 429, 502, 503 and 504 the adapter retries once when the requested wait is at most three seconds. Longer waits, timeouts, malformed JSON and invalid quotations leave a retryable failure while retained audio is available. Successful reports persist model identity, rubric/prompt versions, latency, supplied usage and optional estimated cost. Keys, raw provider bodies and transcripts do not belong in diagnostic logs. The development log records observed errors and distinguishes fixture tests from live verification.

For strict coaching, the worker supplies a list of exact phrases drawn from the current transcript. A provider schema-generation error or invalid feedback triggers one fresh generation, followed by the same local schema and quotation checks. If validation still fails, the attempt remains retryable. Whisper transcripts can normalize grammar or omit hesitations. The coaching report quotes the recognized text.
The strict request represents evidence with short quote IDs. The backend resolves each ID to the original transcript phrase before saving or displaying the report. Groq GPT-OSS uses a 4,096-token completion budget to accommodate structured feedback and reasoning.
