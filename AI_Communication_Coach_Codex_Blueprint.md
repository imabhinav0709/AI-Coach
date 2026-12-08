# AI Communication Coach — Product Blueprint & Codex Build Specification

**Document type:** Product Requirements Document (PRD), UX direction, technical blueprint and implementation brief  
**Version:** 1.0 — working specification for MVP development  
**Date:** 3 December 2026  
**Status:** Proposed direction; validate with users before treating business assumptions as final

---

## 0. Instructions for Codex

You are helping build a production-minded, responsive web application called **[Working name: SpeakUp / name to be finalized]**.

Build the product described in this document. Treat this file as the source of truth for the initial implementation. Do not invent extra product modules or redesign the product into a generic AI dashboard.

### Non-negotiable product and UX principles

1. The product is an **AI communication coach**, not merely an English grammar checker.
2. The first release must make the **JAM / timed speaking practice loop** excellent.
3. The interface must feel like a thoughtfully designed human product: warm, clear, editorial, calm and purposeful.
4. **Do not use the stereotypical AI SaaS layout**: no permanent left sidebar full of feature links, no wall of metric cards, no excessive gradients, glowing AI orbs, robot illustrations, or generic "AI-powered" dashboard template.
5. Use task-focused navigation, strong typography, generous whitespace, meaningful visual hierarchy and clear next actions.
6. The first practice should be possible as a guest, without forcing account creation.
7. Feedback must be kind, specific, evidence-based and actionable. Never shame the learner.
8. Do not claim to measure confidence, emotion, personality or accent quality from a voice recording.
9. Do not fabricate pronunciation accuracy from a transcript. Pronunciation assessment requires a suitable dedicated service or validated method.
10. Build the frontend and backend as maintainable systems. Keep AI provider integrations replaceable.

### Working assumptions

- Initial launch market: India, with an architecture that can support global users later.
- Initial audience for validation: college students and fresh graduates who want better English and communication skills. The product should not be hard-coded for students only.
- Platform: responsive website first; mobile apps later.
- Frontend: Next.js + TypeScript.
- Backend: Python + FastAPI.
- Database/auth/storage: PostgreSQL + Supabase (or equivalent adapters where appropriate).
- AI: provider-agnostic speech-to-text and LLM integrations.
- Business model: free tier plus paid individual plans and future college subscriptions. Pricing is not final.

---

## 1. Product vision

### Product promise

**Practise any conversation. Express your thoughts clearly. Become a better communicator.**

The platform helps people improve communication through realistic speaking practice, supportive AI feedback, targeted exercises and visible progress over time.

### What the product is

A personal communication training platform that combines:

- English language development
- Verbal communication
- Organizing and expressing ideas
- Listening and responding
- Professional communication
- Public speaking and presentations
- Interview and group discussion preparation
- Everyday real-world conversations

English is an important part of communication, but it is not the entire product.

### North-star principle

Do not compete by listing AI features. Compete by helping users communicate better in real life.

The product should be able to understand a learner's recurring difficulties, recommend useful practice, explain corrections and test whether the learner can apply a skill in a new situation.

---

## 2. Target users and launch strategy

### Long-term audience

Anyone who wants to improve communication.

### Initial validation segment

Start by recruiting college students and fresh graduates, particularly people who:

- Understand some English but hesitate to speak.
- Struggle to organize their thoughts.
- Need practice for JAM sessions, group discussions and placements.
- Know technical or academic material but find it difficult to explain clearly.
- Want a supportive, affordable alternative to expensive coaching.

Do not make the product architecture or copy exclusive to engineering students.

### User needs

1. A safe place to practise without embarrassment.
2. Simple instructions and beginner-friendly exercises.
3. Feedback that identifies exact words or moments to improve.
4. Practice that adapts to the user's level.
5. Evidence of progress, not arbitrary scores.
6. Language support for understanding instructions and explanations.

---

## 3. Product pillars

Organize the product around five understandable pillars. Do not expose every future feature in the first release.

### A. Practise

- JAM / impromptu speaking
- Timed topic speaking
- Interview practice
- AI conversations
- Group discussion (later)
- Presentation practice (later)

### B. Learn

- Grammar through real speaking mistakes
- Contextual vocabulary
- Sentence formation
- Pronunciation practice, when a reliable assessment provider is integrated
- Listening and response exercises
- Better ways to express an idea

### C. Simulate

- Everyday situations
- Classroom and college situations
- Workplace conversations
- Customer interactions
- Professional and interview situations
- User-described situations ("My Situation")

### D. Improve

- Communication profile
- Recurring mistake tracker
- Personalized practice recommendations
- Weekly learning plan
- Before-and-after assessments
- Progress history

### E. Connect (later)

- Speaking challenges
- Peer practice rooms
- College-level challenges
- Community and team activities

Community features are not part of the MVP.

---

## 4. MVP scope: JAM speaking practice

### MVP objective

A new user can open the website, start a practice without logging in, choose a topic and timing, prepare, record speech, receive useful AI feedback, retry and compare attempts.

### Core user flow

`Home → Setup → Prepare → Speak → Analyse → Feedback → Retry / Progress`

### Screen 1 — Home

Purpose: make the first action obvious and reduce anxiety.

Content:
- A human, encouraging headline, e.g. "A little speaking practice goes a long way."
- Today's suggested topic with difficulty and estimated time.
- Primary CTA: "Start a practice".
- Secondary action: "Choose a topic".
- A short explanation that the first practice does not require an account.
- A small "How it works" explanation.
- Future modules may be shown as understated "Coming later" content, but must not compete with the main action.

Avoid a large dashboard full of scores for a first-time guest.

### Screen 2 — Setup

Controls:
- Topic, with a "Give me another topic" action.
- Topic category: Everyday life, Education, Technology, Work, Society, Business, Open topic.
- Difficulty: Beginner, Intermediate, Advanced.
- Preparation time: 30 seconds, 1 minute, 2 minutes, 5 minutes.
- Speaking time: 30 seconds, 1 minute, 2 minutes, 3 minutes, 5 minutes.
- Hint language: English initially; prepare architecture for Telugu, Hindi and more.
- Hint toggle: on/off.

Do not overload this screen. Use clear labels and sensible defaults.

### Screen 3 — Prepare

Show:
- Large, legible countdown.
- Topic.
- Up to three idea prompts.
- Up to five useful words with simple meanings (not just a word list).
- A simple speaking structure such as Point → Reason → Example → Closing.
- Option to hide hints.
- Primary CTA: "I'm ready to speak".

The hints should support thinking, not provide a complete answer. Users should be able to practise without hints.

### Screen 4 — Speak

Requirements:
- Ask for microphone permission at the point of use and explain why.
- Show a clear recording indicator.
- Show the remaining speaking time.
- Show the topic without unnecessary distractions.
- Include Stop / Finish action.
- Include a calm reminder such as "Mistakes are okay. Keep going."
- Handle denied permission, missing microphone, silence and recording failures gracefully.
- Do not upload audio before the user has consented.

### Screen 5 — Analysing

Show genuine processing stages based on backend status:
1. Preparing the recording.
2. Writing down the words.
3. Measuring pace and pauses.
4. Preparing feedback.

Do not fake progress or claim a stage is complete when it is not. If processing fails, explain what happened and offer retry.

If no usable speech is detected, let the user record again without losing the topic setup.

### Screen 6 — Feedback

Feedback must be concise by default.

Show:
- One specific strength.
- The two most important improvements.
- The learner's exact words.
- A corrected or improved version.
- A short explanation in simple English.
- Optional explanation in the selected hint language.
- Measured speech details where reliable: speaking duration, words per minute, detected filler count, long-pause count.
- Expandable transcript and detailed analysis.
- CTA: "Try the same topic again".
- Secondary CTA: "See my progress".

Do not overwhelm beginners with ten corrections at once. Prioritize two.

### Screen 7 — Retry comparison

Compare first and second attempt:
- Speaking duration.
- Words per minute, when valid.
- Long pauses.
- Filler words.
- Whether the targeted correction was applied.
- A short, encouraging summary.

Do not imply that faster speech is always better. Appropriate pace depends on clarity and context.

### Screen 8 — Progress

For guests:
- Show current session and a small local/session history where feasible.
- Explain that creating an account saves progress across devices.
- Provide a clear delete-recording action.

For signed-in users:
- Practice history.
- Speaking time.
- Practice streak (optional and non-punitive).
- Trend of selected speech measures.
- Skill-level history.
- Delete individual recordings and account data controls.

---

## 5. AI feedback and evaluation policy

### Feedback philosophy

The AI is a supportive coach, not an examiner.

It should:
- Use simple, respectful language.
- Refer to the learner's actual words.
- Give one strength and at most two priority fixes by default.
- Explain why a correction helps.
- Offer a short practice task.
- Preserve the learner's intended meaning.
- Never invent personal facts or examples the learner did not provide.
- Use blanks or ask a follow-up if required information is missing.

### Assessment dimensions

For JAM MVP:
1. Content and relevance — addresses the topic and gives a relevant point/example.
2. Structure — clear opening, main idea and ending.
3. Language — grammar and word choice.
4. Delivery — duration, pace, pauses, fillers and repetition.

Later dimensions:
- Pronunciation and intelligibility, using a dedicated validated service.
- Listening and response quality.
- Interview follow-up handling.
- Interaction and turn-taking.

### Important limitations

- Do not score confidence, emotion, personality or character.
- Do not penalize an understandable Indian or regional accent.
- Do not equate accent similarity with communication quality.
- A transcript alone cannot establish pronunciation accuracy.
- Do not treat an LLM's subjective score as objective truth.
- Distinguish measurable audio features from language-model judgments.
- Show evidence for important feedback (the exact phrase or measured observation).

### Suggested structured feedback contract

Use validated JSON schema / Pydantic models. A conceptual shape:

```json
{
  "strength": {
    "title": "Clear opinion",
    "evidence": "You clearly stated your view in the opening."
  },
  "priority_fixes": [
    {
      "category": "grammar",
      "original_text": "I am go to college",
      "suggested_text": "I go to college",
      "explanation": "Use the base verb for a regular habit.",
      "practice_prompt": "Say two sentences about your daily routine."
    },
    {
      "category": "content",
      "original_text": "",
      "suggested_text": "",
      "explanation": "Add one relevant example to support your point.",
      "practice_prompt": "Give one example from your experience."
    }
  ],
  "speech_metrics": {
    "duration_seconds": 58,
    "words_per_minute": 92,
    "filler_count": 4,
    "long_pause_count": 2,
    "measurement_quality": "estimated"
  },
  "transcript": "..."
}
```

This is a contract example, not a claim that all fields are available from every speech provider. Make unavailable measurements nullable and expose quality/confidence metadata.

### Evaluation consistency

- Version the evaluation rubric and prompts.
- Test repeated evaluations for consistency.
- Build a small human-reviewed test set with consent.
- Test different proficiency levels, accents, microphone quality and noisy environments.
- Do not compare scores across rubric versions without calibration.
- Allow users to report incorrect feedback.

---

## 6. Long-term differentiating capabilities

These are roadmap items, not MVP requirements.

### 6.1 Personal Communication Profile

Build a profile from repeated practice:
- Current learning goals.
- Self-selected proficiency level.
- Recurring language errors.
- Typical speech patterns.
- Topics practised.
- Exercises completed.
- Areas the user wants to improve.

Only store what is necessary. Give users visibility and control.

### 6.2 Personalized Learning Engine

The engine should:
1. Identify repeated mistakes.
2. Prioritize the most useful skill to practise.
3. Generate a short targeted exercise.
4. Schedule a later review.
5. Test transfer using a different topic.
6. Update the learner profile based on evidence.

### 6.3 AI Conversation Partner

- Voice-based, turn-taking conversations.
- Adjustable difficulty and conversation speed.
- Realistic roles and situations.
- Corrections after the conversation by default.
- Optional beginner mode with gentle, limited corrections.
- Conversation summary and next practice recommendation.

### 6.4 My Situation

User describes a conversation they need to have. The system creates a roleplay and plays the other person.

Examples:
- Ask a professor for an extension.
- Explain a delay to a manager.
- Ask a customer a clarifying question.
- Introduce yourself to a new colleague.
- Disagree respectfully in a meeting.

### 6.5 Interview Studio

- Self-introduction.
- HR questions.
- Behavioral questions.
- Project explanation.
- Follow-up questions based on the user's answer.
- End-of-session report.

### 6.6 Listening and Response

- Listen to a question or short conversation.
- Identify the main point.
- Respond appropriately.
- Ask a relevant follow-up.
- Receive feedback on listening and response quality.

### 6.7 Explain It Better

Exercises such as:
- Explain a technical project in 60 seconds.
- Explain a complex concept in simple language.
- Summarize a short story.
- Explain a problem and its solution.

### 6.8 Group Discussion and Community

Defer real-time multiplayer and peer rooms until the core product has retention and moderation capacity.

---

## 7. UX and visual design direction

### Critical design requirement

The frontend must **not look like a generic AI SaaS dashboard**.

Avoid:
- Permanent left sidebar with a long list of AI features.
- Dense metric-card dashboards.
- Generic gradient backgrounds and glowing AI effects.
- Robot/brain/AI-orb illustrations.
- Excessive pill buttons and badges.
- Overuse of rounded cards.
- Empty charts that exist only to look analytical.
- A layout that makes every feature equally prominent.

### Desired visual character

Create a human-centered, editorial, calm and premium learning product.

Design references in spirit:
- A well-designed learning publication.
- A modern language-learning product.
- A thoughtful writing/workspace tool.
- A friendly coaching experience.

Do not copy another product's interface.

### Navigation model

Use a **top navigation bar** on desktop rather than a permanent left sidebar.

Suggested desktop navigation:
- Brand mark / product name on left.
- Practice
- Learn
- Situations
- Progress
- Account/avatar on right.

Keep navigation concise. Use a "More" menu for future or secondary destinations.

On mobile:
- Compact top bar.
- Bottom navigation with 3–4 destinations: Home, Practice, Progress, Profile.
- Use contextual navigation inside a practice flow.
- Keep the speaking screen distraction-free.

### Homepage layout

Use an editorial landing/dashboard hybrid:
1. Top navigation.
2. Welcome line and one clear primary action.
3. Featured "Today's practice" area with topic, level and duration.
4. A small "Continue where you left off" section for returning users.
5. A compact "Choose how to practise" area with a few clear options.
6. A small progress insight for returning signed-in users.
7. A helpful explanation of how the coach works.

Do not show all future modules as equal-sized cards.

### Practice experience

- One main task per screen.
- Large timer and readable topic.
- Minimal controls.
- Clear progress through the practice stages.
- Strong visual distinction between preparation and recording.
- High contrast and accessible text.
- No unnecessary sidebar during speaking.
- Respect reduced-motion preferences.

### Feedback experience

Use a readable coaching report, not a dense analytics dashboard:
- A short headline.
- One strength.
- Two priority fixes.
- Exact transcript evidence.
- Expandable detailed metrics.
- One next action.

### Design system

Use a restrained palette. Suggested starting point:
- Warm off-white / paper background.
- Deep ink / charcoal text.
- One confident blue or teal accent.
- Muted neutral borders.
- A restrained success color for genuine positive states.
- Error colors only for actual errors.

Typography:
- Use a high-quality sans-serif such as Inter, Manrope or Plus Jakarta Sans.
- Use a strong editorial heading scale.
- Body text must remain comfortable to read.
- Avoid tiny uppercase labels everywhere.

Layout:
- Generous whitespace.
- Clear grid and alignment.
- Moderate corner radii.
- Subtle shadows only when useful.
- Responsive breakpoints.
- Keyboard-accessible controls.
- Visible focus states.

The visual design should feel crafted by a product designer, not generated from a dashboard template.

---

## 8. Technical architecture

### Stack

| Layer | Choice |
|---|---|
| Frontend | Next.js + TypeScript |
| Styling | Tailwind CSS or a consistent CSS system |
| UI components | Accessible, composable components; avoid over-customizing a template |
| Backend | Python + FastAPI |
| Database | PostgreSQL |
| Auth | Supabase Auth or equivalent |
| File storage | Private object storage |
| Speech-to-text | Provider adapter; test multiple services |
| LLM feedback | Provider adapter with structured outputs |
| Audio measurements | Python audio-processing tools |
| Background jobs | Queue/worker for transcription and evaluation |
| Deployment | Vercel for frontend; managed cloud for API/worker |
| Monitoring | Error tracking, structured logs and cost metrics |

### Architecture principles

- Keep business logic in FastAPI so a future React Native app can reuse it.
- Keep providers behind interfaces/adapters.
- Never expose API secrets in the browser.
- Use private storage and signed access where appropriate.
- Use background jobs for audio processing.
- Track cost and latency per session.
- Store evaluation and prompt versions.
- Make guest practice possible with short-lived anonymous session IDs.
- Rate-limit guest endpoints to prevent abuse.
- Do not store raw audio longer than needed unless the user opts to save it.

### Core processing pipeline

`Audio capture → consent check → upload → speech recognition → speech measurements → evaluation → structured feedback → save session → progress update`

### Suggested backend modules

- `auth`
- `users`
- `topics`
- `practice_sessions`
- `recordings`
- `transcription`
- `speech_metrics`
- `evaluation`
- `feedback`
- `learning_profiles`
- `recommendations`
- `progress`
- `billing` (later)

### Initial API outline

```text
POST   /api/v1/guest-sessions
GET    /api/v1/topics/today
POST   /api/v1/topics/generate
POST   /api/v1/practice-sessions
GET    /api/v1/practice-sessions/{session_id}
POST   /api/v1/practice-sessions/{session_id}/recording
POST   /api/v1/practice-sessions/{session_id}/analyse
GET    /api/v1/practice-sessions/{session_id}/feedback
POST   /api/v1/practice-sessions/{session_id}/retry
GET    /api/v1/progress/summary
GET    /api/v1/progress/history
DELETE /api/v1/recordings/{recording_id}
```

Adapt endpoint details to the implementation, but keep API contracts documented and versioned.

---

## 9. Data model — initial entities

Use PostgreSQL. The schema should be normalized enough to support future practice modes.

Suggested tables:

- `users`
- `user_profiles`
- `guest_sessions`
- `topics`
- `practice_sessions`
- `recordings`
- `transcripts`
- `speech_measurements`
- `evaluations`
- `evaluation_items`
- `feedback_items`
- `learning_profiles`
- `skill_observations`
- `recommended_exercises`
- `practice_attempts`
- `consent_records`

Important:
- Use UUID primary keys.
- Store timestamps in UTC.
- Store the user's preferred locale/time zone separately.
- Track consent and retention policy.
- Make audio deletion possible.
- Avoid storing sensitive information that is not required.
- Do not expose individual student recordings or feedback to colleges without explicit user consent.

---

## 10. Privacy, safety and accessibility

- Explain microphone use before requesting permission.
- Recording starts only after clear user action and permission.
- Show when recording is active.
- Provide delete controls.
- Provide account and data deletion workflows.
- Use encryption in transit and at rest through managed services.
- Keep audio private; do not create public recording URLs.
- Define a retention policy.
- Obtain explicit opt-in before using recordings for research or model training.
- Do not show individual performance to colleges without the student's permission.
- Do not infer sensitive traits from voice.
- Do not score emotion, confidence or personality.
- Provide captions/transcripts where useful.
- Support keyboard navigation and screen readers.
- Respect reduced motion.
- Design for low-bandwidth and mobile browsers.

---

## 11. Business model — hypotheses to validate

Potential model:
- Free: limited practice sessions.
- Basic: affordable individual subscription.
- Pro: more practice, detailed reports and personalized plans.
- College: institution subscription with aggregate cohort insights.

The previously discussed price ranges (₹99 and ₹199–299 per month) are only hypotheses. Validate willingness to pay and AI cost before finalizing pricing.

Do not sell access to student-level performance data. Institutional analytics should be aggregated and privacy-protective.

---

## 12. Validation and success metrics

Do not define success by sign-ups alone.

Track:
- Landing-page to first-practice conversion.
- First practice completion.
- Time to first useful feedback.
- 7-day and 30-day retention.
- Sessions per active user.
- Retry rate.
- Percentage of users who complete recommended exercises.
- AI feedback error reports.
- Cost per evaluated session.
- Processing latency.
- Willingness to pay.
- Measurable skill transfer to new topics.

### Initial pilot hypothesis

Recruit 20–50 users. Observe:
- Do they understand the flow without help?
- Do they trust the feedback?
- Do they retry?
- Do they return in week two?
- Can they apply corrections to a different topic?
- Would some users pay for continued use?

A target such as one-third returning in week two can be used as an initial experiment threshold, not a universal benchmark.

---

## 13. Development roadmap

Build in milestones and move forward based on validation, not dates alone.

### Milestone 0 — Discovery and technical spike
- Interview 15–20 potential users.
- Test speech-to-text with 20 consented sample recordings.
- Compare providers for beginner speech and Indian English.
- Test whether filler words and pauses are preserved/measured reliably.
- Prototype AI feedback and review it with a human coach/teacher.
- Finalize the MVP scope.

**Exit:** The team has evidence that the core experience is useful and technically feasible.

### Milestone 1 — JAM MVP
- Landing page and top navigation.
- Guest practice.
- Setup and topic generation.
- Preparation and speaking timers.
- Microphone recording.
- Upload and processing status.
- Speech-to-text.
- Basic speech measurements.
- Supportive AI feedback.
- Retry and attempt comparison.
- Basic progress/history.
- Recording deletion.

**Exit:** A complete and reliable JAM loop works on desktop and mobile browsers.

### Milestone 2 — Personalization
- User account and saved history.
- Communication profile.
- Repeated mistake tracking.
- Targeted exercises.
- Weekly recommendations.
- Skill progress.

**Exit:** Practice recommendations are based on prior sessions.

### Milestone 3 — Interview and conversation
- Interview practice.
- AI conversation partner.
- Listening and response exercises.
- Explain It Better.

**Exit:** Users can practise multiple communication contexts.

### Milestone 4 — Beta and monetization
- Pilot with 50–100 users.
- Improve evaluation consistency.
- Cost and latency optimization.
- Free and paid plan experiments.
- College pilot.

### Milestone 5 — Expansion
- Android app with React Native.
- My Situation roleplay.
- Group discussion simulation.
- Community challenges.
- More languages.
- iOS app.

---

## 14. Team responsibilities

For a 2–3 person team:

### Member 1 — AI / Speech / Learning
- Speech provider evaluation.
- Audio processing and metrics.
- Evaluation rubrics and structured feedback.
- Personalization logic.
- Human-reviewed test set.

### Member 2 — Full-stack engineering
- Next.js frontend integration.
- FastAPI backend.
- Database and authentication.
- Storage and background workers.
- Deployment and monitoring.

### Member 3 — Product / UX / Growth (if available)
- User interviews.
- UI/UX design and design system.
- Frontend support.
- QA and accessibility.
- Pilot operations and product analytics.

With two members, combine product/UX with frontend and keep one clear owner for product decisions.

---

## 15. Codex implementation instructions

### Before coding

1. Inspect the existing repository and identify its current framework, dependencies and conventions.
2. Do not overwrite working code without understanding it.
3. Create or update a concise implementation plan.
4. Identify environment variables and provide `.env.example`.
5. Confirm the frontend and backend can run locally.
6. Create a README with setup instructions.

### Implementation order

1. Establish project structure and design tokens.
2. Build the responsive landing page and top navigation.
3. Build the JAM flow with mock data and working client-side timers.
4. Implement microphone capture and recording states.
5. Implement FastAPI session and recording endpoints.
6. Add speech provider adapter.
7. Add structured evaluation provider adapter.
8. Build feedback and retry comparison screens.
9. Add persistence and progress.
10. Add tests, error states and accessibility checks.

### Frontend quality requirements

- Build reusable components, but avoid generic component-library aesthetics.
- Use real content and realistic empty/loading/error states.
- All buttons must work.
- No dead navigation links.
- No fake analytics or fabricated progress.
- No placeholder AI scores presented as real results.
- Use mock data only when clearly labeled during development.
- Make the experience responsive from small mobile screens upward.
- Ensure recording controls are obvious and accessible.
- Avoid layout shifts during timers and processing.
- Add skeletons only where they help.

### Testing requirements

- Unit tests for timers, session state and evaluation parsing.
- API tests for session creation, upload, analysis and deletion.
- Frontend tests for the complete JAM flow.
- Test denied microphone permission.
- Test no microphone found.
- Test silence/no speech.
- Test upload failure and provider timeout.
- Test refresh/navigation during a session.
- Test mobile Safari and Chrome where available.
- Test guest-to-account progression.
- Test data deletion.

### Definition of done for JAM MVP

A user can:
1. Open the website without logging in.
2. Start a practice.
3. Select a topic and timers.
4. Prepare and see optional hints.
5. Grant microphone permission.
6. Record speech and stop it.
7. See real processing status.
8. Receive structured, useful feedback.
9. Retry the topic.
10. Compare attempts.
11. Delete the recording.
12. Create an account to save progress.

The experience must work on a typical mobile browser as well as desktop.

---

## 16. Explicitly out of scope for the first MVP

Do not build these unless the product owner explicitly changes scope:

- Native Android/iOS applications.
- Real-time multiplayer group discussions.
- Social feed or messaging.
- AI video avatars.
- Custom foundation speech models.
- Complex leaderboards.
- College admin dashboards.
- Full subscription/billing system before validating usage.
- Advanced pronunciation scoring before choosing and validating a specialist provider.
- Emotion, confidence or personality detection.

---

## 17. Product decisions still requiring validation

These are intentionally not presented as final facts:

1. Final brand name, domain and trademark availability.
2. Exact first customer segment and acquisition channel.
3. Speech-to-text provider based on real sample testing.
4. LLM provider and cost per session.
5. Whether Telugu/Hindi hints are in the first release or the next release.
6. Final scoring rubrics and whether to show numeric scores at all.
7. Guest recording retention duration.
8. Free-tier limits and subscription pricing.
9. Whether colleges are an early sales channel or a later channel.
10. Human evaluation process for validating AI feedback.

---

## 18. Product north star

**Help people become better communicators in real life — one useful practice session at a time.**

Build a product that listens carefully, teaches kindly, adapts intelligently and proves improvement through practice.

The JAM MVP is the first doorway. The long-term product is a personal communication coach.

