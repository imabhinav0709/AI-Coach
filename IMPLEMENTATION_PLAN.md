# SpeakUp JAM implementation plan

The [product blueprint](AI_Communication_Coach_Codex_Blueprint.md) governs scope. The repository starts with the blueprint alone. SpeakUp is a working name. Each stage below ends with a runnable check. Keep test fixtures in tests and show actual service failures in the product.

## 1. Establish the project and validate the speech path

Set up Next.js with TypeScript, FastAPI, PostgreSQL migrations, private object storage and a separate worker. Provide a README, a secret-free .env.example and local startup commands for the web app, API, worker and dependencies. Document the versioned API through FastAPI. Use UUIDs, UTC timestamps and separate locale and time-zone fields.

Run a thin vertical test early. Send a consented recording through private upload, transcription, measurements and structured evaluation. Record provider capabilities, latency and cost. In parallel, the discovery milestone calls for 15–20 interviews, a comparison of speech providers on 20 consented recordings, and coach review of feedback. Track those as human validation work. Keep the provider choice provisional until that evidence is available.

**Gate** — Start both applications locally, run migrations against a clean database, check worker connectivity and inspect a real transcript and evaluation. Confirm which measurements survive transcription, especially fillers and pauses.

## 2. Build Home, Setup and Prepare

Use a speaking-workbook visual direction. On desktop, place a large editorial headline beside a ruled topic sheet containing today's question, difficulty, time and start action. On mobile, stack the page in reading order and keep navigation compact. Use paper, ink, a deep teal accent, generous margins, readable body type and tabular timer digits. Reserve the strongest visual emphasis for the action on the current screen.

Connect today's suggestion, topic selection and regeneration to the topic API. Support all seven categories, open topics, three levels and every specified timer preset. Default to English hints behind a locale-aware interface. Persist setup and the preparation deadline. Offer up to three thinking prompts, five words with meanings, a simple speaking structure and a hide-hints control. Let the learner move on early. Show resume and progress content only when records exist.

**Gate** — Test filters, custom topics, hint visibility, deadline expiry, background-tab timing and refresh. Check the home-to-prepare path at phone and desktop widths, with keyboard navigation, visible focus and reduced motion.

## 3. Record and upload a real attempt

Create short-lived guest identities and owner-scoped sessions and attempts. Explain microphone use before requesting permission. Start capture on user action, choose a supported browser recording format, display recording state and remaining time, and release microphone tracks on all exits. Make analysis upload consent explicit and distinguish it from opting to keep audio. Preserve the setup on recording failure and keep a captured take available for upload retry while the page is open.

**Gate** — Record and replay a real test take locally. Exercise permission denial, absent device, interrupted capture, timer expiry, manual stop, refresh and failed upload. Verify no pre-consent upload, private storage, size limits, guest rate limiting and owner-only access.

## 4. Process the attempt and present coaching

Persist worker transitions for preparing the recording, transcribing words, measuring delivery and preparing feedback. Make duplicate submissions and retries safe. Recover from worker interruption and provider timeout. Offer a new take on silence or unusable speech.

Store transcript, measurement provenance and quality, rubric version and prompt version. Calculate duration and WPM only from valid inputs. Return unavailable filler or pause counts as null. Evaluate relevance, structure, language and delivery through a replaceable provider. Validate exact quotations against the transcript. Present a short coaching report with one evidenced strength, up to two priority improvements, a meaning-preserving revision, an explanation and a practice task. Provide expandable details and an incorrect-feedback reporting action. Exclude unsupported voice-trait and pronunciation judgments.

**Gate** — Test upload-to-feedback through the API, status ordering, silence, provider timeout, malformed output, invented quotations and unavailable metrics. Repeat evaluations against reviewed samples. Run one live provider-backed browser journey and inspect the actual report.

## 5. Retry, compare and save progress

Link attempts to the same setup and earlier correction. Compare duration, valid WPM, fillers and pauses side by side. Show evidence when a learner applies the targeted correction and allow an inconclusive result. Use neutral language about pace. Keep guest history small and resumable. Add account creation, secure transfer of the guest's attempts and cross-device history, speaking time, trends and evidence-backed skill observations. Keep comparisons within compatible rubric versions.

Implement individual recording deletion, account and data deletion, and expiry of unsaved audio. Make retention configurable and visible before upload. Handle deletion during a job so a late result cannot restore deleted data. Keep research use separately opt-in.

**Gate** — Complete two genuine takes, compare them, create an account and retrieve the same attempts in another browser session. Test ownership isolation, transfer retries, deletion and expiry across storage, database and active jobs.

## 6. Qualify the complete JAM loop

Run unit tests for timers, session state and evaluation parsing, API integration tests for the complete recording lifecycle, and browser tests from landing through comparison, saving and deletion. Exercise low-bandwidth conditions, screen-reader announcements, mobile layouts, navigation recovery, Chrome and mobile Safari where available. Record device or service coverage that still needs hands-on verification.

Add privacy-conscious operational events for conversion, completion, retry, time to feedback, retention, feedback reports, cost and latency. Validate usefulness and transfer with the pilot. Keep pricing, translated hints, the final brand and exact retention duration open for product validation.

**Release gate** — Demonstrate all twelve items in blueprint section 15 on desktop and mobile, including a real recording, a grounded report, retry comparison, deletion and account saving. Report automated, live-service and human validation results separately.
