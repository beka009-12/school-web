# Temporary E2E CI Disable Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Temporarily stop Playwright from running in GitHub Actions while retaining the E2E suite and fixing editor resolution for `bun:test`.

**Architecture:** CI continues to run dependency installation, Prisma generation and migration, type checking, linting, unit/API tests, and production build. Only the Chromium installation and Playwright execution steps are removed. Bun test declarations are provided through a development-only dependency.

**Tech Stack:** GitHub Actions, Bun 1.3.10, TypeScript, Playwright

## Global Constraints

- Preserve `tests/e2e`, `playwright.config.ts`, `test:e2e`, and `@playwright/test`.
- Do not run E2E as part of this change.
- Use a Conventional Commit in English.

---

### Task 1: Disable E2E in CI and add Bun test declarations

**Files:**
- Modify: `.github/workflows/ci.yml`
- Modify: `package.json`
- Modify: `bun.lock`

**Interfaces:**
- Consumes: existing `bun run check` and `bun run build` scripts.
- Produces: CI workflow without Playwright steps and TypeScript resolution for `bun:test`.

- [x] **Step 1: Confirm the current workflow invokes E2E**

Run: `rg -n "playwright install|test:e2e" .github/workflows/ci.yml`

Expected: two matches for Chromium installation and E2E execution.

- [x] **Step 2: Remove only the Playwright workflow steps**

Delete these exact lines from `.github/workflows/ci.yml`:

```yaml
      - run: bunx playwright install --with-deps chromium
      - run: bun run test:e2e
```

- [x] **Step 3: Add Bun test declarations**

Run: `bun add --dev @types/bun`

Expected: `@types/bun` is present in `devDependencies` and `bun.lock` is updated.

- [x] **Step 4: Verify the resulting scope**

Run: `bun run check`

Expected: typecheck, lint, unit/API tests, and generated-client check pass.

Run: `APP_ORIGIN=http://localhost:3000 bun --env-file=../../.env run build`

Expected: production build exits with code 0.

Run: `rg -n "playwright install|test:e2e" .github/workflows/ci.yml`

Expected: no matches.

- [x] **Step 5: Commit and push**

```bash
git add .github/workflows/ci.yml package.json bun.lock docs/superpowers/plans/2026-08-07-temporary-e2e-disable.md
git commit -m "ci: temporarily disable e2e checks"
git push origin codex/profile-security-impl
```
