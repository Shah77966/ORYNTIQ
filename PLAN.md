# ORYNTIQ — Build Plan

## 1. Product summary

A web app that teaches AI from first principles to production. Learners start with AI literacy and computer basics, take an entry quiz, follow guided tracks or goal-based roadmaps, study short lessons in very simple English, bookmark lessons, keep private notes, run topic tests and track progress. Admins manage learners and content.

Pinned stack (checked on npm registry, Dec 2026):

- Next.js 16.5.3 (App Router), React 19.3.1, JavaScript only (ESM, `"type": "module"`).
- PostgreSQL 17 via Docker Compose, Prisma ORM 7.10.1 (`prisma-client-js` generator, `@prisma/adapter-pg` 7.10.1, `pg` 8.23.1). Prisma 8 was avoided because its client is TypeScript-only and its API is a full rewrite; Prisma 7 is the current stable line for a pure-JavaScript app.
- Auth.js (`next-auth` 5.0.0-beta.32) Credentials provider + JWT sessions, Argon2id via `argon2` 0.45.3, validation via `zod` 4.6.7.
- Mermaid 13.0.0 (client-rendered diagrams), `react-markdown` 10.1.0 + `remark-gfm` 4.0.1 (safe Markdown, no raw HTML).
- `nodemailer` 11.3.0 for password reset mail (SMTP env vars; reset link logged in dev when SMTP is not set).
- Plain CSS Modules with design tokens in `globals.css`. No CSS framework.
- Tests: Vitest 5.1.2 (unit), Playwright 1.66.1 (E2E), `smtp-server` (E2E mail capture).
- HTTPS front: Caddy 2 (Docker Compose, `tls internal` for local).

## 2. Folder structure

```
/
├── PLAN.md, README.md
├── package.json, package-lock.json, jsconfig.json
├── next.config.mjs, eslint.config.mjs, vitest.config.mjs, playwright.config.js
├── Dockerfile, docker-compose.yml, Caddyfile, .dockerignore
├── .env.example, .gitignore
├── .github/workflows/ci.yml
├── prisma/
│   ├── schema.prisma
│   ├── prisma.config.mjs (runtime config lives at root: prisma.config.mjs)
│   └── migrations/
├── content/
│   ├── goals.json
│   └── topics/<slug>.json           (28 topics, schema-validated)
├── scripts/
│   ├── seed.mjs                     (content + admin user; idempotent)
│   ├── check-content.mjs            (schema, word counts, quiz counts, DAG)
│   └── check-links.mjs              (opens every resource URL, reports status)
├── src/
│   ├── proxy.js                     (Next 16 proxy: CSP nonce + security headers)
│   ├── auth.js                      (Auth.js config + signIn/signOut helpers)
│   ├── app/
│   │   ├── layout.js, globals.css, page.js, error.js, global-error.js, not-found.js, loading.js
│   │   ├── (auth)/signin, signup, forgot-password, reset-password
│   │   ├── (app)/layout.js          (app shell: sidebar desktop, top/bottom nav mobile)
│   │   ├── (app)/dashboard/page.js
│   │   ├── (app)/entry-quiz/page.js
│   │   ├── (app)/tracks/page.js, tracks/[id]/page.js
│   │   ├── (app)/topics/page.js, topics/[slug]/page.js, topics/[slug]/test/page.js
│   │   ├── (app)/roadmaps/page.js, roadmaps/[id]/page.js  (detail also serves public links)
│   │   ├── (app)/admin/page.js, learners/page.js, learners/[id]/page.js,
│   │   │        content/page.js, content/[slug]/page.js
│   │   └── api/
│   │       ├── auth/[...nextauth]/route.js
│   │       ├── auth/signup/route.js, forgot-password/route.js, reset-password/route.js
│   │       ├── health/route.js
│   │       ├── study/heartbeat/route.js
│   │       ├── entry-quiz/route.js, entry-quiz/[id]/submit/route.js
│   │       ├── topics/[slug]/test/route.js
│   │       ├── test-attempts/[id]/submit/route.js
│   │       ├── roadmaps/route.js, roadmaps/[id]/route.js
│   │       └── admin/learners/[id]/disable/route.js, admin/content/[slug]/route.js,
│   │           admin/export/route.js
│   ├── components/                  (shell, cards, quiz runner, mermaid, markdown, forms…)
│   │   └── *.module.css
│   └── lib/
│       ├── db.js                    (PrismaClient singleton with PrismaPg adapter)
│       ├── passwords.js             (argon2id hash/verify)
│       ├── validation.js            (Zod schemas for API inputs)
│       ├── api.js                   (JSON helpers, errors, origin/CSRF check, auth guards)
│       ├── rate-limit.js            (in-memory fixed-window limiter)
│       ├── logger.js                (structured JSON logs)
│       ├── email.js                 (nodemailer transport)
│       ├── content-schema.js        (Zod schema for topic files, areas, resources)
│       ├── content.js               (load/validate /content files)
│       ├── seed.js                  (seed logic, shared by CLI and tests)
│       ├── grading.js               (pure grading, entry quiz scoring, recommendation)
│       ├── roadmap.js               (pure DAG validation + Kahn ordering, progress)
│       ├── progress.js              (pure streak, weak areas, next topic)
│       ├── tracks.js                (guided-track definitions and pure progress logic)
│       ├── track-queries.js         (server data access for guided tracks)
│       ├── lesson-page.js           (lesson position and prerequisite refresher helpers)
│       ├── study-tools.js           (bookmark/note helpers and note limit)
│       ├── csv.js                   (CSV escaping + formula-injection guard)
│       └── queries.js               (server data access for pages)
└── tests/
    ├── unit/*.test.js
    └── e2e/*.spec.js, global-setup.mjs, helpers.js
```

## 3. Database schema (Prisma)

Enums: `Role { LEARNER ADMIN }`, `TopicStatus { DRAFT PUBLISHED }`.

| Model | Key fields | Notes |
|---|---|---|
| User | id, name?, email @unique, passwordHash, role, disabledAt?, sessionVersion Int default 0, lastActiveAt?, createdAt, updatedAt | JWT carries `sessionVersion`; password reset bumps it. Disabled users are rejected on every request. |
| PasswordResetToken | id, userId, tokenHash @unique (sha256), expiresAt, usedAt?, createdAt | 30 min expiry, single use. |
| Topic | id, slug @unique, title, area, level, minutes, summary, order Int, status, content Json, publishedAt?, createdAt, updatedAt | `content` holds whyItMatters, simple, deep, workedExample, exercise, mistakes, diagram, visualSteps, glossary, resources, quiz? No — quiz lives in QuizQuestion. |
| TopicPrerequisite | topicId, prerequisiteId (@@id) | Edges of the prerequisite DAG. Cycles rejected at seed and roadmap build. |
| QuizQuestion | id, topicId, stableId, question, choices Json, answer Int, explanation, @@unique([topicId, stableId]) | Never sent to clients with `answer`/`explanation` before submission. |
| TestAttempt | id, userId, topicId, startedAt, submittedAt?, passed?, score?, correctCount?, totalCount?, questionIds String[], answers Int[], points Json? (details) | `questionIds` = DB ids served; answers = chosen indexes (-1 = unanswered). Graded on server. |
| EntryAttempt | id, userId, startedAt, submittedAt?, score?, questionIds String[], answers Int[], areas Json?, strongAreas String[], weakAreas String[], recommendedSlug? | Entry quiz across all areas; "I don't know" = -1. |
| TopicProgress | userId, topicId (@@id), viewedAt?, completedAt?, bestScore Int?, lastScore Int?, attempts Int, lastMode?, lastSection?, lastVisualStep Int?, lastPositionAt? | completed when a test is passed (score >= 80). Resume fields remember the last read section or visual step. |
| StudyActivity | userId, topicId, day "YYYY-MM-DD" (UTC), seconds Int, @@unique([userId, topicId, day]) | Heartbeat from topic page; capped per request; basis for time spent and streak. |
| Bookmark | userId, topicId (@@id), createdAt | Private saved-lesson marker; shown on the dashboard Saved lessons list. Cascades with user/topic deletion. |
| LessonNote | userId, topicId (@@id), body, createdAt, updatedAt | Private per-lesson note, up to 5,000 characters; blank save clears it. Cascades with user/topic deletion. |
| PracticeReview | id, userId, questionId, dueAt, intervalIndex Int default -1, correctCount Int default 0, wrongCount Int default 0, lastReviewedAt?, createdAt, updatedAt, @@unique([userId, questionId]) | Spaced-review card for a learner/question. Wrong answers reschedule after 10 minutes; correct answers advance through 1, 3, 7, 14, 30 days. Cascades with user/question deletion. |
| Roadmap | id, ownerId, goalId, title, description, isPublic Boolean default false, createdAt, updatedAt | Private by default; readable by anyone only when shared. |
| RoadmapItem | roadmapId, topicId (@@id), position Int | Ordered snapshot of the goal closure. |

Indexes on foreign keys used for lookups (userId, topicId, submittedAt).

## 4. API (JSON; errors `{ error: { code, message, fields? } }`)

Mutating routes require JSON `Content-Type` and same-origin (`Origin`/`Sec-Fetch-Site` check). All auth/quiz/admin routes rate limited.

Public:
- `GET /api/health` → DB ping, version, uptime; 200/503.

Auth:
- `POST /api/auth/signup` `{name?, email, password}` → creates LEARNER (role never accepted from client).
- Auth.js `GET|POST /api/auth/[...nextauth]` (Credentials sign-in, sign-out, csrf, session).
- `POST /api/auth/forgot-password` `{email}` → always `{ok:true}`; emails link `APP_URL/reset-password?token=…`.
- `POST /api/auth/reset-password` `{token, password}` → sets new Argon2id hash, bumps `sessionVersion`.

Learner (session required):
- `POST /api/study/heartbeat` `{slug, seconds}` → adds study time, marks topic viewed, updates `lastActiveAt`.
- `POST /api/topics/[slug]/bookmark` `{bookmarked: boolean}` → idempotently adds/removes a private bookmark.
- `PUT /api/topics/[slug]/note` `{body}` → trims and saves a private note (max 5,000 characters); an empty body deletes it.
- `PUT /api/topics/[slug]/resume` `{mode:'read', section}` | `{mode:'visual', visualStep}` -> upserts the learner's resume position (rate limited, validated section and clamped step).
- `GET /api/practice/next` -> due practice card first, then an unseen published question prioritized by started topics and curriculum order; otherwise `{question:null, nextReview}`; sanitized without answer/explanation.
- `POST /api/practice/answer` `{questionId, choice}` -> grades on the server, updates PracticeReview with the spaced-review schedule, returns correctness, correct answer, explanation, next review label and due/total stats.
- `POST /api/entry-quiz` → sanitized questions (2 per area), attempt id.
- `POST /api/entry-quiz/[id]/submit` `{answers:[{questionId, choice|null}]}` → score, areas, weak/strong, recommended topic, explanations.
- `POST /api/topics/[slug]/test` → sanitized 5-question test (answers/explanations stripped), excludes previous attempt's questions, attempt id.
- `POST /api/test-attempts/[id]/submit` `{answers:[{questionId, choice}]}` → score, passed (>=80), per-question explanation, updates progress and seeds wrong answers into PracticeReview due in 10 minutes.
- `GET /api/roadmaps`, `POST /api/roadmaps` `{goalId}` → build ordered closure from DAG. `GET|PATCH|DELETE /api/roadmaps/[id]` (owner; GET also public if `isPublic`; PATCH `{isPublic}`).

Admin (role ADMIN checked on server):
- `POST /api/admin/learners/[id]/disable` `{disabled: boolean}` (cannot disable self).
- `PUT /api/admin/content/[slug]` `{…lesson fields, quiz?, status?}` → Zod validated, cannot unpublish while published dependents need it.
- `GET /api/admin/export?type=learners|attempts` → CSV (proper escaping, formula-injection guard).

## 5. Grading & roadmap rules

- Topic test: 5 questions drawn at random from the topic bank (10+). A retry excludes all questions of the user's most recent attempt, so the next attempt is fresh. Correct answers and explanations are only produced by the server after submission. Score = round(correct / total * 100). Pass mark 80%. Unanswered = wrong. Passing marks topic complete and keeps best score.
- Entry quiz: 2 questions per area (8 areas = 16), each rendered with an "I don't know" option (submitted as `null`). Per-area percent = correct / asked. Strong area >= 80%, weak area < 60%. Recommendation: earliest topic by seed order in the weakest area (tie: lowest percent, then area order); if no weak area, the first topic not yet passed.
- Roadmaps: closure = goal topics + all transitive prerequisites. Kahn topological sort, priority = topic seed order. Unknown topic or cycle → typed error; seed and content check fail on cycles. Progress = completed items / total items; next item = first not completed in order.
- Streak: consecutive UTC days with study activity, ending today or yesterday.
- Weak areas (dashboard/admin): areas whose average best test score is below 80% among attempted topics; entry-quiz weak areas shown until tests exist.
- Lesson resume: read mode saves the visible section (scroll offset 140px, debounced 500ms); visual mode saves the clamped step index (debounced 250ms), flushed on pagehide/visibility/unmount. Resume banner or `?resume=1` restores position; dashboard Continue lesson shows uncompleted topics ordered by last position.
- Practice mode: wrong answers (from Practice or a failed topic test) due in 10 minutes with `intervalIndex = -1`; each correct answer advances the index through 1, 3, 7, 14 and 30 days (capped at 30). Due cards come first (oldest due), then unseen questions from started topics, then curriculum order.
- Read aloud: clean lesson Markdown/text into readable sections, split into chunks of at most 220 characters on sentence/word boundaries, and use browser speechSynthesis with Pause/Resume/Stop. Lesson tabs use roving tabindex with ArrowLeft/ArrowRight/Home/End and proper aria-selected/controls/labelledby relationships.

## 6. Content rules

- `/content/topics/*.json` validated by Zod. Required: why it matters, simple + deep explanation (>= 1200 words total), worked example, code exercise with hints and solution, >= 4 common mistakes, diagram, >= 1 visual step (mermaid + text), prerequisites, glossary (>= 5 terms), 3–6 verified HTTPS resource links, >= 10 quiz questions with explanations.
- Language: very simple English, short sentences, each technical word explained at first use and added to the glossary.
- Links: `scripts/check-links.mjs` opens every URL and reports status; only URLs returning 200 are kept.
- Topics (28): ai-literacy, computer-basics, math-basics, python, traditional-ai, machine-learning, neural-networks, cnns, rnn-lstm, transformers, llms, prompting, fine-tuning, vision-models, vlms, diffusion, embeddings, vector-databases, rag, mcp, tool-use, agents, agent-harness, orchestration, evaluation, inference-deployment, mlops, safety.
- Areas (8): Foundations; Classic AI & ML; Deep Learning; LLMs & Prompting; Vision & Generative AI; Retrieval & RAG; Agents & Tools; Production & Safety.

## 7. Milestones (each ends with lint, unit tests, build, commit)

1. **Setup, DB, auth, roles**: scaffold, Prisma schema + migration, Postgres via Compose, Auth.js, Argon2id, signup/signin/signout/forgot/reset, rate limits, role guards, seed first admin, design tokens + shells, health check, error/loading pages.
2. **Content schema + 3 topics**: Zod schema, content validator, seed pipeline, 3 complete sample topics (math-basics, python, machine-learning) with verified links and 10+ quizzes.
3. **Quizzes**: entry quiz, topic tests, grading module, tests, results UI, dashboard basics.
4. **Roadmaps & progress**: goals file, DAG builder, roadmap CRUD + sharing, study heartbeat, progress dashboard (completion, scores, weak areas, streak, next topic), topic search, lesson page, visual mode (Mermaid steps).
5. **Admin panel**: learner list/detail (scores, weak areas, time, last activity), disable accounts, CSV export, content editing/publishing.
6. **Remaining 23 topics** in small batches (3–4 per batch) with link checks, validation, quiz UI checks.
7. **Security, tests, deployment**: CSP/headers review, unit tests (grading, roadmap, CSV, rate limit, validation), Playwright E2E (sign up, entry quiz, study, test, roadmap, admin access control, reset password via local SMTP), Docker Compose with Caddy HTTPS, CI workflow, README (setup, env, backup/restore, deploy).
8. **Learner ease and on-ramp**: guided tracks pages and navigation, dashboard track entry point, On this page lesson outline, prerequisite Quick refresher cards with pass status, lesson position label, Previous/Next lesson navigation, `ai-literacy` and `computer-basics` lessons, `New to AI? Start here` goal, updated counts and tests.
9. **Personal study tools**: private lesson bookmarks and notes with PostgreSQL migration, bookmark/note APIs, lesson-page bookmark toggle and note editor with save status, dashboard Saved lessons list with note markers, validation/helper tests and E2E persistence checks.
10. **Lesson resume and progress memory**: TopicProgress resume fields and migration, validated `/api/topics/[slug]/resume`, debounced read-section and visual-step saving with pagehide flush, resume banner, `?resume=1` restore, dashboard Continue lesson card, resume helper tests and E2E resume flow.
11. **Practice mode and spaced review**: PracticeReview schema and migration, pure scheduling/prioritization helpers, `/api/practice/next` and `/api/practice/answer`, wrong topic-test answers seeded into practice, `/practice` page with PracticeRunner, sidebar/mobile nav entry, dashboard due-review CTA, unit tests and E2E scheduling/due-card/topic-test-seeding flow.
12. **Read-aloud and accessibility**: pure read-aloud text builder and chunk splitter, ReadAloudButton using speechSynthesis with Pause/Resume/Stop and live status, roving keyboard tabs with ARIA tab/panel checks, unit tests, E2E with a speechSynthesis stub, and documentation updates.

## 8. Verification strategy

- `npm run lint` (ESLint `--max-warnings=0`), `npm test` (Vitest), `npm run build` (Next production build; warnings treated as failures), `node scripts/check-content.mjs`, `node scripts/check-links.mjs`.
- E2E against a production build with a dedicated test database, plus a local SMTP capture server.
- Docker Compose smoke test: build images, migrate, seed, `curl -k https://localhost/api/health`.
- Report at the end: what works, what could not be verified in this environment, and which lessons need human review (all generated content is flagged for review).
