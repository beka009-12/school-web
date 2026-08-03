# Quality and Security Verification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the profiles/security release reproducibly verifiable with clean lint/build, CI, integration/E2E coverage, accurate documentation, and a final security review.

**Architecture:** Keep quality tooling at repository boundaries: package scripts for local use, GitHub Actions for pull requests, Playwright for critical browser journeys, and documented deployment/bootstrap procedures. Do not add infrastructure that the project does not use.

**Tech Stack:** Bun, TypeScript, ESLint 9, Next.js 16, Prisma 7, GitHub Actions, Playwright, SCSS.

## Global Constraints

- Execute both preceding 2026-08-03 plans first.
- CI must not use production secrets or a production database.
- `.env.example` contains names and safe placeholders only.
- Do not commit `.env`, generated Prisma output, browser mockups, test traces, or coverage.
- A release is not complete while lint, typecheck, tests, generated-client drift, or build fails.

---

### Task 1: Clean lint baseline and runtime dependencies

**Files:**
- Modify: `src/components/dashboard/stats-cards/StatsCards.tsx`
- Modify: `src/components/layout/header/Header.tsx`
- Modify: `src/components/layout/profile-hero/ProfileHero.tsx`
- Modify: `src/components/admin/week-table/WeekTable.tsx`
- Modify: `app/layout.c.tsx` (rename to `app/app-providers.tsx`)
- Modify: `app/layout.tsx`
- Modify: `package.json`
- Modify: `postcss.config.mjs`
- Modify: `.gitignore`

**Interfaces:**
- Produces: zero-error lint baseline and production-safe providers.

- [ ] **Step 1: Fix React 19 lint errors**

Remove mount-state effects used only to hide initial rendering; derive render output without synchronous `setState` in effects. Move locale-cookie mutation into one focused client helper/route so `Header` and `ProfileHero` do not duplicate it. Remove unused imports.

For TanStack Table's known React Compiler warning, contain the disable comment at the narrow `useReactTable` call with a reason; do not disable the rule globally.

- [ ] **Step 2: Restrict devtools to development**

Render React Query Devtools only when `process.env.NODE_ENV === "development"`. Rename `layout.c.tsx` to `app-providers.tsx` and export `AppProviders` with an explicit props interface.

- [ ] **Step 3: Remove unused dependencies**

Remove the currently unused `react-hook-form`, `recharts`, `tailwindcss`, and `@tailwindcss/postcss` packages. Delete `postcss.config.mjs` because the application uses SCSS modules only. Move `@types/pg` to devDependencies. Run `bun install` to update `bun.lock`.

- [ ] **Step 4: Ignore visual-companion artifacts**

Add `/.superpowers/` to `.gitignore`.

- [ ] **Step 5: Verify and commit**

Run: `bun run lint && bunx tsc --noEmit`

```bash
git add app src package.json bun.lock postcss.config.mjs .gitignore
git commit -m "chore: clean lint and dependency baseline"
```

### Task 2: Package scripts and GitHub Actions

**Files:**
- Modify: `package.json`
- Create: `.github/workflows/ci.yml`
- Create: `.env.test.example`

**Interfaces:**
- Produces: `test`, `typecheck`, `check`, and `check:generated` scripts; pull-request CI.

- [ ] **Step 1: Add exact scripts**

```json
{
  "test": "bun test",
  "typecheck": "tsc --noEmit",
  "check:generated": "bun run generate-api && git diff --exit-code -- src/api/generated",
  "check": "bun run typecheck && bun run lint && bun run test && bun run check:generated"
}
```

- [ ] **Step 2: Add CI with PostgreSQL service**

Use Ubuntu, Bun pinned from `bun.lock`, PostgreSQL 16 service, test-only secrets, `bun install --frozen-lockfile`, `prisma generate`, `prisma migrate deploy`, `bun run check`, and `bun run build`. Cache Bun downloads, not `node_modules`.

Set test env values explicitly, including a 32+ character session secret, safe localhost app origin, cron secret, and valid school coordinates.

- [ ] **Step 3: Verify workflow syntax and local scripts**

Run: `bun run check`

Expected: exit 0 and generated API remains unchanged.

- [ ] **Step 4: Commit**

```bash
git add package.json .github/workflows/ci.yml .env.test.example
git commit -m "ci: add profile security quality gates"
```

### Task 3: API integration tests

**Files:**
- Create: `tests/helpers/test-database.ts`
- Create: `tests/helpers/test-session.ts`
- Create: `tests/api/auth.test.ts`
- Create: `tests/api/profile.test.ts`
- Create: `tests/api/admin-teachers.test.ts`
- Modify: `package.json`

**Interfaces:**
- Produces: isolated database-backed API/service tests for authorization and mutations.

- [ ] **Step 1: Add isolated test helpers**

Use a dedicated `TEST_DATABASE_URL`; refuse to run when the database name does not contain `test`. Reset only named application tables inside the test database. Never derive destructive targets from `DATABASE_URL`.

- [ ] **Step 2: Test auth and profile boundaries**

Cover generic invalid credentials, five-failure lockout, inactive login, valid session, stale session version, forced PIN restriction, own profile projection, incorrect current PIN, successful PIN change, and logout cookie destruction.

- [ ] **Step 3: Test director operations**

Cover teacher denial, admin success, duplicate phone conflict, create/update/reset/deactivate/activate, temporary PIN returned only from mutation, old session rejection, audit actions, and audit metadata without `pin` or `pinHash` keys.

- [ ] **Step 4: Test concurrent uniqueness**

Run two teacher creates with the same phone and two check-ins for the same user/date. Assert one success and one stable `409`, never `500`.

- [ ] **Step 5: Verify and commit**

Run: `bun test tests/api`

```bash
git add tests package.json
git commit -m "test: cover profile security api flows"
```

### Task 4: Browser smoke tests

**Files:**
- Modify: `package.json`
- Create: `playwright.config.ts`
- Create: `tests/e2e/profile-security.spec.ts`
- Modify: `.gitignore`

**Interfaces:**
- Produces: `test:e2e` for critical user journeys.

- [ ] **Step 1: Install and configure Playwright**

Add `@playwright/test` as a dev dependency, Chromium as the CI browser, `baseURL: http://127.0.0.1:3000`, trace on first retry, and a web server command using the test environment.

- [ ] **Step 2: Write role/profile journeys**

Test director login → create teacher → copy temporary PIN → teacher forced change → teacher profile → logout. Then test teacher receives 403/redirect for `/admin/teachers` and director can open teacher detail, reset PIN, deactivate, and see retained attendance.

Grant browser geolocation with coordinates inside the configured school radius for attendance paths; add a separate outside-radius rejection test.

- [ ] **Step 3: Ignore artifacts and verify**

Ignore `/playwright-report/`, `/test-results/`, and traces. Run: `bun run test:e2e`.

- [ ] **Step 4: Commit**

```bash
git add package.json bun.lock playwright.config.ts tests/e2e .gitignore
git commit -m "test: add profile security browser flows"
```

### Task 5: README, environment example, cron, and PWA

**Files:**
- Rewrite: `README.md`
- Create: `.env.example`
- Create or modify: `vercel.json`
- Modify: `public/manifest.json`
- Create: `public/icon-192.png`
- Create: `public/icon-512.png`

**Interfaces:**
- Produces: reproducible local/deployment setup and valid installable manifest.

- [ ] **Step 1: Write safe environment template**

List database URLs, session/app/cron secrets, school coordinates/radius, and optional bootstrap credentials. Use empty values or obvious non-secret localhost examples.

- [ ] **Step 2: Rewrite README**

Document prerequisites, Bun install, PostgreSQL creation, env setup, Prisma migration/generation, explicit director bootstrap, dev/build/test commands, teacher creation flow, cron behavior, Vercel deployment, HTTPS geolocation requirement, and security limitations of browser geo.

- [ ] **Step 3: Configure Vercel cron safely**

Change the cron handler to `GET`, require a non-empty validated `CRON_SECRET`, and configure `vercel.json` to call `/api/cron/auto-close` at `55 17 * * 1-5` (23:55 Asia/Bishkek on weekdays). Keep the handler scoped to the current Bishkek date. Add a test proving missing secret and `Bearer undefined` are rejected.

- [ ] **Step 4: Fix PWA assets**

Create real 192×192 and 512×512 PNG icons matching the existing M brand and align manifest theme color with the app. Verify both files exist and have the declared dimensions.

- [ ] **Step 5: Commit**

```bash
git add README.md .env.example vercel.json public/manifest.json public/icon-192.png public/icon-512.png app/api/cron
git commit -m "docs: add secure setup and deployment guide"
```

### Task 6: Final security review and release verification

**Files:**
- Create: `docs/security/profile-security-review.md`

**Interfaces:**
- Produces: evidence-backed security review and release checklist.

- [ ] **Step 1: Run automated security checks**

Run `bun audit --production`. Record exact high/critical findings and remediate direct production dependencies before release.

Search for sensitive leaks:

```bash
rg -n "console\.(log|info|warn|error).*pin|pinHash|temporaryPin" app src scripts
rg -n "session\.role|ADMIN_PIN|api/check-phone|api/register" app src scripts
```

Expected: no PIN logging, no cookie-role authorization, no runtime plaintext admin PIN comparison, and no public registration/enumeration routes.

- [ ] **Step 2: Review authorization matrix**

Document and verify anonymous, forced-PIN teacher, active teacher, inactive teacher, and admin access for every new page/API. Every admin endpoint must call `requireAdmin()` before accessing target data.

- [ ] **Step 3: Run complete release commands**

Run:

```bash
bun run check
bun run test:e2e
bun run build
git status --short
```

Expected: all commands exit 0; working tree contains only the new review document before its commit.

- [ ] **Step 4: Write review document**

Record threat model, controls, residual browser-geolocation spoofing risk, dependency-audit result, authorization matrix, commands/results, and any accepted low-risk findings with rationale. Do not state that geolocation is tamper-proof.

- [ ] **Step 5: Commit**

```bash
git add docs/security/profile-security-review.md
git commit -m "docs: record profile security review"
```
