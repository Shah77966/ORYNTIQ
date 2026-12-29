# ORYNTIQ

> A Smarter Path to Knowledge.

ORYNTIQ is an AI learning platform that takes a learner from AI literacy and computer basics through math, Python, LLMs, agents, RAG and production deployment. It is a complete Next.js application with accounts, an entry quiz, guided tracks, 28 practical lessons with resume and read-aloud, bookmarks and private lesson notes, topic tests, spaced-review practice, personal roadmaps, public roadmap sharing, study-time tracking and an admin panel.

All lesson content lives in versioned JSON files under `content/topics/`. The lessons were generated with AI assistance and are flagged for human review before you rely on them for public teaching.

## Features

- **Accounts**: email/password sign-up and sign-in, Argon2id password hashing, forgot/reset password by email, account disabling, server-side session invalidation.
- **Guided learning**: a 16-question entry quiz across 8 subject areas that recommends a starting topic.
- **Guided tracks**: three ordered paths (`Start from zero`, `Build with LLMs`, `Deploy AI safely`) with a clear outcome, prerequisites note, per-track progress and a direct next-lesson action. Tracks are also linked from the sidebar, mobile navigation and dashboard.
- **Lessons**: 28 topics with why-it-matters, simple and deep explanations, a worked example, a code exercise, a Mermaid diagram, step-by-step visual mode, common mistakes, glossary, quiz and curated HTTPS links. Lesson pages include an On this page jump-link outline, Quick refresher cards for prerequisites (with pass status), lesson position and Previous/Next lesson navigation in curriculum order.
- **Lesson resume and accessibility**: reading position or visual step is saved automatically, with a resume banner and a dashboard Continue lesson card. Read lesson reads the lesson aloud in chunks with pause, resume and stop controls; the mode tabs support arrow, Home and End keyboard navigation.
- **Beginner on-ramp**: `ai-literacy` and `computer-basics` start from zero with no math or coding background. A new `New to AI? Start here` roadmap goal combines them with math and Python; the entry quiz now recommends AI literacy first for a complete beginner.
- **Personal study tools**: bookmark any lesson to add it to the dashboard's Saved lessons list, and keep a private note (up to 5,000 characters) on each lesson. Bookmarks and notes are stored in PostgreSQL and are only visible to the signed-in learner.
- **Topic tests**: 5-question tests drawn from a 12-question bank per topic. 80% is a pass, best score and attempts are saved, and passing marks a topic complete. Wrong answers are added to spaced-review practice.
- **Practice mode**: mixed questions from across the curriculum. Wrong answers return after 10 minutes; correct answers advance through 1, 3, 7, 14 and 30 day reviews. Practice prioritizes due cards, then unseen questions from started topics. The dashboard shows due reviews and links to Practice in the navigation.
- **Roadmaps**: goal templates expand to include every prerequisite in a safe order. Roadmaps can be kept private or shared through a public link, and show completion progress.
- **Progress tracking**: dashboard with completion, scores, weak areas, study time and streaks. Study time is recorded with a periodic heartbeat on lesson pages.
- **Admin panel**: platform totals, learner list and detail pages (scores, weak areas, study time, attempts), account disable/re-enable, CSV exports for learners and attempts, and a content editor with draft/publish guards for prerequisites and dependents.
- **Production hardening**: nonce-based Content-Security-Policy, security headers, HSTS and secure cookies behind HTTPS, signed same-origin checks on API writes, per-route rate limits, and password reset tokens that are hashed, single-use and expire after 30 minutes.

## Tech stack

- Next.js 16 (App Router) and React 19, plain JavaScript with JSDoc-free ESLint setup (`eslint-config-next`)
- PostgreSQL 17 via Prisma 7 (driver adapter `@prisma/adapter-pg`)
- Auth.js v5 (`next-auth`) with credentials provider and JWT sessions backed by database checks
- Zod validation, Nodemailer, Mermaid, React Markdown
- Vitest for unit tests, Playwright for end-to-end tests
- Docker Compose with Caddy for HTTPS deployment

## Quick start (local development)

Prerequisites: Node.js 22.12 or newer, npm, and either Docker Desktop or an existing PostgreSQL server.

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your environment file and edit it:

   ```bash
   cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
   ```

   Generate a strong auth secret and put it in `AUTH_SECRET`:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

   Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_NAME` for the first admin account. Also set `DATABASE_URL` and `TEST_DATABASE_URL` to match your PostgreSQL instance. The default values match the Docker command below.

3. Start PostgreSQL (skip if you have your own server):

   ```bash
   docker run -d --name ai-learning-db-dev ^
     -e POSTGRES_USER=ai_learning ^
     -e POSTGRES_PASSWORD=devpassword ^
     -e POSTGRES_DB=ai_learning ^
     -p 5432:5432 postgres:17-alpine
   ```

   On macOS/Linux use `\` instead of `^`. Create the test database used by E2E tests as well:

   ```bash
   docker exec ai-learning-db-dev psql -U ai_learning -d postgres -c "CREATE DATABASE ai_learning_test OWNER ai_learning;"
   ```

4. Apply database migrations and seed the content:

   ```bash
   npm run db:deploy
   npm run db:seed
   ```

   `db:seed` is idempotent. It creates or promotes the admin account from your env values and upserts all topics, prerequisites and quiz questions from `content/topics/*.json`. It also records the content in PostgreSQL so the app can serve it.

5. Start the app:

   ```bash
   npm run dev
   ```

   Open <http://localhost:3000>. For a local production check use `npm run build` and then `npm run start`.

   If port 3000 is busy, use another port: `npm run dev -- -p 3100` (or `npm run start -- -p 3100`).

### Using the app

- **Learner**: create an account → dashboard → follow a guided track from Tracks or take the entry quiz (16 questions across 8 areas) → Topics (search and filter by area) → open a lesson, bookmark it, write a private note, use Read aloud or the On this page outline or prerequisite Quick refresher, read and switch to Visual mode (with keyboard arrow keys if you like), then use Previous/Next lesson links to return later from the dashboard Continue lesson card or resume banner → take the 5-question topic test (80% to pass), answer mixed questions in Practice where wrong answers return after 10 minutes and correct answers move up the review schedule → find saved lessons and due reviews on the dashboard → build a roadmap from a goal on Roadmaps → share it with a public link if you want.
- **Admin**: sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` → Admin from the sidebar. Review totals, open Learners for details, disable/re-enable accounts, download learner/attempt CSVs, and edit content in Content. A draft lesson is visible only to admins and returns 404 to learners.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Next.js dev server |
| `npm run build` / `npm run start` | Build and serve the production app |
| `npm run lint` | ESLint with `--max-warnings=0` |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Playwright E2E against a rebuilt production build, a clean `*_test` database and a local SMTP capture server |
| `npm run db:migrate` | Create/apply a development migration (`prisma migrate dev`) |
| `npm run db:deploy` | Apply committed migrations (`prisma migrate deploy`) |
| `npm run db:seed` | Seed admin, topics, prerequisites and questions |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run content:check` | Validate the current content files against the schema |
| `npm run content:check:complete` | Validate content and require all curriculum topics and goals |
| `npm run content:links` | Check every resource link with live HTTP requests (slow, needs network; optional slug arguments such as `node scripts/check-links.mjs transformers llms` limit the check) |

## Environment variables

| Variable | Purpose |
| --- | --- |
| `APP_URL` | Public URL used in password reset links, origin checks and emails. Local dev: `http://localhost:3000`. Compose HTTPS: `https://localhost` or your real HTTPS domain |
| `DATABASE_URL` | PostgreSQL connection string used by the app, Prisma CLI and seed |
| `AUTH_SECRET` | Auth.js signing secret. Use at least 32 random characters |
| `AUTH_TRUST_HOST` | `true` when behind Caddy or another reverse proxy |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | First admin account created by `npm run db:seed` (password needs 10+ chars with a letter and a digit) |
| `ADMIN_FORCE_RESET` | Optional. Set to `true` to reset the existing admin password to `ADMIN_PASSWORD` and re-enable the account on next seed |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Password reset email. When `SMTP_HOST` is empty, development logs the reset link and production logs an error instead of sending email |
| `COOKIE_SECURE` | `true` when served over HTTPS so Auth.js cookies use `__Secure-`/`__Host-` names and the Secure flag |
| `HSTS` | `true` to send `Strict-Transport-Security` (only use over HTTPS) |
| `TEST_DATABASE_URL` | Database for Playwright E2E and separate test runs. The E2E harness refuses to reset databases whose name does not end in `_test` |
| `POSTGRES_PASSWORD`, `POSTGRES_USER`, `POSTGRES_DB` | Docker Compose PostgreSQL credentials and database name (only used by `docker-compose.yml`) |
| `APP_DOMAIN`, `HTTP_PORT`, `HTTPS_PORT` | Optional Docker Compose Caddy site address and host ports |

Do not commit `.env`. `.env.example` documents the defaults and production-only settings.

## Content authoring and validation

- Topic files live in `content/topics/<slug>.json` and goals in `content/goals.json`.
- The Zod schema in `src/lib/content-schema.js` requires: why it matters, simple and deep explanations (at least 1200 words together), worked example, code exercise with hints and solution, at least 4 common mistakes, Mermaid diagram, visual steps, prerequisites, glossary with at least 5 terms, 3–6 HTTPS resources, and at least 10 quiz questions with explanations.
- Run `npm run content:check:complete` before committing content changes. Run `npm run content:links` after editing links and keep only URLs that return 200.
- Re-run `npm run db:seed` after changing content. Seed replaces the stored lesson content, prerequisites and quiz questions for every topic in the file set while preserving learner progress and attempts.
- Every lesson generated by an AI assistant needs a human accuracy review, especially technical explanations, code snippets, external links and quiz answers.

## Testing

### Unit tests

```bash
npm test
```

Vitest covers API error handling and CSRF-style origin checks, validation, grading, roadmap DAG building, guided-track progress, lesson position/prerequisite refresher logic, lesson resume helpers, spaced-review scheduling and practice prioritization, read-aloud clean-text and chunking helpers, bookmark/note validation and helpers, progress and weak-area logic, CSV escaping, rate limits, password hashing, content schema checks, security headers/CSP and reset token helpers.

### End-to-end tests

```bash
npm run test:e2e
```

The Playwright config and `scripts/e2e-server.mjs` do the following on every run:

1. Build the production app using E2E environment overrides.
2. Clear the schema of the database in `TEST_DATABASE_URL` (it must end with `_test`), apply migrations and seed the 28 topics plus an E2E admin.
3. Start a local SMTP capture server (`127.0.0.1:2525`, HTTP inspection on `127.0.0.1:2526`).
4. Start the Next.js production server on `http://localhost:3100` (from the existing production build).

The suite covers sign-up, sign-out/sign-in and bad passwords, guest redirects, password reset through the captured email and single-use token, the full entry quiz, guided tracks and progress, topic search/filtering, lesson Mermaid diagrams and visual mode, visual-step and reading-section resume with the dashboard Continue lesson card and resume banner, Previous/Next lesson navigation, bookmarking a lesson, saving and reloading a private note, saved lessons and note markers on the dashboard, study heartbeat recording, two passing topic tests, practice scheduling (wrong answers in 10 minutes, correct answers after 1 day, due-card retrieval and dashboard due count), wrong topic-test answers seeding practice reviews, keyboard-accessible lesson tabs and chunked read-aloud with a speech-synthesis stub, roadmap creation/order/private and public sharing, admin page/API authorization, learner disable/re-enable, CSV download and the admin content list.

Make sure ports 3100, 2525 and 2526 are free and Docker/PostgreSQL is running. If Playwright browsers are missing, install Chromium with `npx playwright install chromium`.

The reset-password test needs `SMTP_HOST` overridden to the capture server, which the E2E environment does automatically.

### CI

`.github/workflows/ci.yml` runs two jobs on pushes and pull requests:

- `verify`: `npm ci`, `npm run lint`, `npm run content:check:complete`, `npm test`, `npm run build`.
- `e2e`: PostgreSQL 17 service database ending in `_test`, `npm ci`, Playwright Chromium install, `npm run test:e2e`, and uploads the Playwright report on failure.

External link checking is not part of CI because third-party sites can be slow or rate-limit requests; run `npm run content:links` manually or on a schedule.

## Production deployment with Docker Compose and Caddy

`docker-compose.yml` runs three services: PostgreSQL (`db`), the app (`app`) and Caddy (`caddy`) as an HTTPS reverse proxy. The app image runs migrations and the idempotent seed on every start, then serves Next.js on port 3000 inside the Compose network.

1. Create a `.env` file (or export variables in your shell) with at least:

   ```dotenv
   POSTGRES_PASSWORD=<url-safe database password>
   AUTH_SECRET=<at least 32 random characters>
   ADMIN_EMAIL=admin@example.com
   ADMIN_PASSWORD=<strong admin password>
   ADMIN_NAME=Platform Admin
   APP_URL=https://localhost
   COOKIE_SECURE=true
   HSTS=true
   # Optional password reset email:
   # SMTP_HOST=smtp.example.com
   # SMTP_PORT=587
   # SMTP_SECURE=false
   # SMTP_USER=...
   # SMTP_PASS=...
   # SMTP_FROM="ORYNTIQ <no-reply@example.com>"
   ```

   `POSTGRES_PASSWORD`, `AUTH_SECRET` and `ADMIN_PASSWORD` are required by Compose interpolation. Keep `POSTGRES_PASSWORD` URL-safe (letters, digits, `-`, `_`) because it is embedded in `DATABASE_URL`.

2. Build and start:

   ```bash
   docker compose up -d --build
   ```

   Watch progress with `docker compose ps` and `docker compose logs -f app`. All three services have health checks; `caddy` starts after the app is healthy.

3. Check HTTPS locally (Caddy uses its own internal certificate authority, so use `-k`):

   ```bash
   curl -k https://localhost/api/health
   ```

   Open <https://localhost> in a browser and accept the local certificate warning. Sign in with the admin credentials, or create a learner account.

4. Useful commands:

   ```bash
   docker compose logs -f app      # app, migration and seed output
   docker compose restart app      # re-run migrations and seed, then restart
   docker compose down             # stop services, keep data volumes
   docker compose down -v          # stop and DELETE all database and Caddy data
   ```

### Using a real domain

- Set `APP_URL=https://your-domain.example` and `APP_DOMAIN=your-domain.example`.
- Edit `Caddyfile` to replace `{$APP_DOMAIN:localhost}` with your domain (or keep the env var) and **remove `tls internal`** so Caddy obtains a public Let's Encrypt certificate automatically.
- Point the domain's DNS at the server and allow inbound TCP 80 and 443. Change `HTTP_PORT`/`HTTPS_PORT` only when testing locally or behind another load balancer.
- Keep `COOKIE_SECURE=true` and `HSTS=true`. Leave `AUTH_TRUST_HOST=true` behind Caddy.
- On first boot keep `ADMIN_PASSWORD` strong. After the admin exists you can remove `ADMIN_FORCE_RESET` and optionally rotate the password by setting `ADMIN_FORCE_RESET=true` and restarting once.
- Put the Compose files in a private deployment directory, restrict `.env` permissions, and back up the `pgdata` volume regularly.

### Security notes

- API mutations check `Origin`/`Referer`/`Sec-Fetch-Site` against `APP_URL` and the request host, reject cross-site requests and use JSON-only bodies.
- Passwords use Argon2id. Reset tokens are random 32-byte values stored only as SHA-256 hashes, expire after 30 minutes, are single-use, and resetting a password invalidates existing sessions and other reset tokens.
- Sessions are JWTs but every request re-checks the user in the database, so disabling a learner or changing a password takes effect immediately.
- Rate limits are in-memory per Node.js process. They protect a single instance; for multiple app replicas add a shared rate limiter at the proxy or swap `src/lib/rate-limit.js` for a shared store.
- Content-Security-Policy uses per-request nonces with `strict-dynamic`; `style-src` still permits inline styles because the UI uses inline style attributes and Mermaid injects styles. Revisit this if you remove those usages.

## Backup and restore

The backup examples use a POSIX shell (bash/zsh). On Windows, run them in WSL or Git Bash, or use `docker compose exec -T ... > file` and `Get-Content file -Raw | docker compose exec -T ...` in PowerShell.

### Docker Compose deployment

Create a compressed plain-SQL backup of the `pgdata` database (run from the directory containing `docker-compose.yml`):

```bash
mkdir -p backups
docker compose exec -T db pg_dump -U ai_learning -d ai_learning --clean --if-exists | gzip > backups/ai_learning-$(date +%Y%m%d-%H%M%S).sql.gz
```

Restore into a running `db` service (this replaces database objects):

```bash
gunzip -c backups/ai_learning-YYYYMMDD-HHMMSS.sql.gz | docker compose exec -T db psql -U ai_learning -d ai_learning
```

For a custom-format backup instead:

```bash
docker compose exec -T db pg_dump -U ai_learning -d ai_learning -Fc > backups/ai_learning-$(date +%Y%m%d-%H%M%S).dump
docker compose exec -T db pg_restore -U ai_learning -d ai_learning --clean --if-exists < backups/ai_learning-YYYYMMDD-HHMMSS.dump
```

If you use different `POSTGRES_USER`/`POSTGRES_DB` values, substitute them. You can also back up the `pgdata` Docker volume while the stack is stopped, or copy files from `/var/lib/postgresql/data` after stopping the database container. Test restores on a separate database before relying on a backup.

### Local development database

```bash
docker exec ai-learning-db-dev pg_dump -U ai_learning -d ai_learning --clean --if-exists > backups/ai_learning-local.sql
docker exec -i ai-learning-db-dev psql -U ai_learning -d ai_learning < backups/ai_learning-local.sql
```

Lesson content is also stored in `content/topics/*.json`; re-running `npm run db:seed` rebuilds topics, prerequisites and quiz questions, but does not recreate learner accounts, test attempts, progress or roadmaps.

## Project structure

```text
content/                 topics/*.json lessons and goals.json
prisma/                  Prisma schema and SQL migrations
scripts/                 seed, content/link checks, E2E launcher and SMTP capture
src/app/                 App Router pages and API routes
src/components/          UI components and CSS Modules
src/lib/                 validation, content schema, grading, progress, roadmap, lesson resume, practice scheduling, read-aloud, study tools, DB, security helpers
tests/unit/              Vitest unit tests
tests/e2e/               Playwright end-to-end tests
docker-compose.yml       production app + PostgreSQL + Caddy HTTPS
Caddyfile                Caddy reverse proxy with automatic HTTPS
Dockerfile               multi-stage production image
```

## Troubleshooting

- **`DATABASE_URL is not set`**: copy `.env.example` to `.env` and fill it in. Docker builds supply a temporary build-only value automatically.
- **Docker Desktop not running**: start Docker Desktop, then `docker start ai-learning-db-dev` if using the local dev container.
- **Port already in use**: run `npm run dev -- -p 3100` or `npm run start -- -p 3100`; for Compose set `HTTP_PORT`/`HTTPS_PORT`. E2E always uses 3100, 2525 and 2526, so stop anything on those ports first.
- **E2E reset fails with "Refusing to clear database"**: `TEST_DATABASE_URL` must point at a database whose name ends in `_test`. Never point it at your development or production database.
- **Password reset page says the link is invalid**: links expire after 30 minutes and work only once. Request a new link. In production make sure SMTP variables are set; otherwise the email is not sent and the server log reports the configuration error.
- **PowerShell strips quotes in inline `node -e`**: write a temporary `.mjs` file or use a here-string instead.
