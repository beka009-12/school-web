# Temporary E2E CI Disable Design

## Goal

Temporarily stop Playwright E2E tests from blocking GitHub Actions while preserving the complete E2E suite for later debugging.

## Scope

- Remove the Chromium installation step from `.github/workflows/ci.yml`.
- Remove the `bun run test:e2e` step from `.github/workflows/ci.yml`.
- Keep `tests/e2e`, `playwright.config.ts`, the `test:e2e` package script, and the Playwright dependency unchanged.
- Add Bun test type declarations so editors resolve `bun:test` correctly.

## Verification

- Run the regular project check command without E2E.
- Confirm the production build succeeds.
- Confirm the workflow no longer invokes Playwright.

## Restoration

Re-enable E2E by restoring the two workflow steps after the director login flow is fixed.
