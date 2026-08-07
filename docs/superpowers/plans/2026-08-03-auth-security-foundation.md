# Auth Security Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace env-based admin login with database-backed authentication, add lockout/session invalidation/logout/forced PIN change, disable public registration, and harden geolocation.

**Architecture:** Keep Next.js route handlers as the HTTP boundary. Put reusable authentication policy in small server-only modules, validate input with Zod, and resolve role/active status from PostgreSQL for every protected operation. Use Bun tests for pure policy and service behavior.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict mode, Prisma 7/PostgreSQL, iron-session, bcryptjs, Zod 4, Bun test.

## Global Constraints

- No `any`; use explicit interfaces and `unknown` only at external boundaries.
- New filenames use kebab-case.
- PIN values and hashes must never be logged or returned except for the one-time temporary PIN introduced in the profiles plan.
- Public registration and phone enumeration must be unavailable when this plan finishes.
- Server authorization never trusts a role stored in the cookie.
- Preserve existing attendance data and lowercase database role values.

---

### Task 1: Security data model and migration

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20260803000000_profile_security/migration.sql`

**Interfaces:**
- Produces: `UserRole`, `AuditAction`, `User.isActive`, `mustChangePin`, `sessionVersion`, `failedLoginAttempts`, `lockedUntil`, `updatedAt`, and `AuditLog`.

- [ ] **Step 1: Add the Prisma models**

Use mapped enum values so existing rows remain valid:

```prisma
enum UserRole {
  TEACHER @map("teacher")
  ADMIN   @map("admin")
}

enum AuditAction {
  TEACHER_CREATED
  TEACHER_UPDATED
  TEACHER_PIN_RESET
  TEACHER_ACTIVATED
  TEACHER_DEACTIVATED
}
```

Change `User.role` to `UserRole @default(TEACHER)` and add:

```prisma
isActive           Boolean    @default(true)
mustChangePin      Boolean    @default(false)
sessionVersion     Int        @default(1)
failedLoginAttempts Int       @default(0)
lockedUntil        DateTime?
updatedAt          DateTime   @updatedAt
auditActions       AuditLog[] @relation("AuditActor")
auditTargets       AuditLog[] @relation("AuditTarget")
```

Add:

```prisma
model AuditLog {
  id        String      @id @default(cuid())
  actorId   String?
  targetId  String?
  action    AuditAction
  metadata  Json?
  createdAt DateTime    @default(now())
  actor     User?       @relation("AuditActor", fields: [actorId], references: [id], onDelete: SetNull)
  target    User?       @relation("AuditTarget", fields: [targetId], references: [id], onDelete: SetNull)

  @@index([actorId, createdAt])
  @@index([targetId, createdAt])
}
```

Add `@@index([date])` to `Attendance`.

- [ ] **Step 2: Write the explicit SQL migration**

Create the enum types, cast existing lowercase roles, add columns/defaults, create `AuditLog`, foreign keys, and indexes. The role conversion must use:

```sql
CREATE TYPE "UserRole" AS ENUM ('teacher', 'admin');
ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "User" ALTER COLUMN "role" TYPE "UserRole" USING ("role"::"UserRole");
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'teacher';
```

- [ ] **Step 3: Validate and generate**

Run: `bunx prisma format && bunx prisma validate && bunx prisma generate`

Expected: all commands exit 0 and generated `UserRole` contains `TEACHER` and `ADMIN` TypeScript members.

- [ ] **Step 4: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/20260803000000_profile_security/migration.sql
git commit -m "feat: add secure user account fields"
```

### Task 2: Environment, phone, API-error, and origin helpers

**Files:**
- Create: `src/lib/env.ts`
- Create: `src/lib/phone.ts`
- Create: `src/lib/api-error.ts`
- Create: `src/lib/origin.ts`
- Create: `src/lib/security-helpers.test.ts`
- Modify: `src/components/ui/phone-input/PhoneInput.tsx`

**Interfaces:**
- Produces: `env`, `normalizePhone(phone): string`, `ApiError`, `errorResponse(error)`, `assertSameOrigin(request): void`.

- [ ] **Step 1: Write failing helper tests**

Test these exact behaviors with `bun:test`:

```ts
expect(normalizePhone("+996 700 12-34-56")).toBe("+996700123456")
expect(() => normalizePhone("0700123456")).toThrow("INVALID_PHONE")
expect(toErrorBody(new ApiError(403, "FORBIDDEN", "Forbidden"))).toEqual({
  error: { code: "FORBIDDEN", message: "Forbidden" },
})
expect(isAllowedOrigin("https://school.example", "https://school.example")).toBe(true)
expect(isAllowedOrigin("https://evil.example", "https://school.example")).toBe(false)
```

- [ ] **Step 2: Run the test and verify failure**

Run: `bun test src/lib/security-helpers.test.ts`

Expected: FAIL because modules do not exist.

- [ ] **Step 3: Implement the helpers**

`env.ts` uses a Zod schema for `DATABASE_URL`, `DIRECT_URL`, `SESSION_SECRET` (minimum 32 chars), `APP_ORIGIN` URL, `CRON_SECRET` (minimum 24 chars), school coordinates/radius, and optional paired `ADMIN_BOOTSTRAP_PHONE`/`ADMIN_BOOTSTRAP_PIN`. Production school geo is required; tests may use explicit test values.

`ApiError` has exact fields:

```ts
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) { super(message) }
}
```

`assertSameOrigin()` accepts only requests whose `Origin` equals `env.APP_ORIGIN`; requests without Origin are accepted only when they carry a valid cron bearer token in the cron route itself.

Move `normalizePhone` out of the client component and re-export/import it from `src/lib/phone.ts`.

- [ ] **Step 4: Run tests and typecheck**

Run: `bun test src/lib/security-helpers.test.ts && bunx tsc --noEmit`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/env.ts src/lib/phone.ts src/lib/api-error.ts src/lib/origin.ts src/lib/security-helpers.test.ts src/components/ui/phone-input/PhoneInput.tsx
git commit -m "feat: add validated security helpers"
```

### Task 3: Database-backed authorization and versioned sessions

**Files:**
- Modify: `src/lib/session.ts`
- Create: `src/lib/auth.ts`
- Create: `src/lib/auth-policy.ts`
- Create: `src/lib/auth-policy.test.ts`
- Modify: `app/(site)/(home)/page.tsx`
- Modify: `app/admin/page.tsx`
- Modify: all protected route handlers under `app/api/attendance`, `app/api/stats`, `app/api/admin`.

**Interfaces:**
- Produces: `AuthenticatedUser`, `requireUser(options?)`, `requireAdmin()`, `isSessionValid(sessionVersion, userVersion)`.

- [ ] **Step 1: Write failing policy tests**

```ts
expect(isSessionValid({ sessionVersion: 2 }, { isActive: true, sessionVersion: 2 })).toBe(true)
expect(isSessionValid({ sessionVersion: 1 }, { isActive: true, sessionVersion: 2 })).toBe(false)
expect(isSessionValid({ sessionVersion: 2 }, { isActive: false, sessionVersion: 2 })).toBe(false)
expect(canAccessApp({ mustChangePin: true }, "/api/profile/pin")).toBe(true)
expect(canAccessApp({ mustChangePin: true }, "/api/attendance/today")).toBe(false)
```

- [ ] **Step 2: Run and verify failure**

Run: `bun test src/lib/auth-policy.test.ts`

- [ ] **Step 3: Implement session and authorization**

Change session data to:

```ts
export interface SessionData {
  userId: string
  sessionVersion: number
}
```

Use a 14-day cookie TTL. `requireUser()` loads the user with `id`, `phone`, `firstName`, `lastName`, `role`, `isActive`, `mustChangePin`, and `sessionVersion`; reject missing, inactive, stale-version, and forced-PIN sessions with stable `ApiError` codes. `requireAdmin()` calls `requireUser()` then checks `role === UserRole.ADMIN`.

Allow an explicit `{ allowPinChangeRequired: true }` option only in profile identity, PIN-change, and logout handlers.

- [ ] **Step 4: Replace direct session checks**

Use `requireUser()` in teacher routes/pages and `requireAdmin()` in admin routes/pages. Do not read `session.role` anywhere.

- [ ] **Step 5: Verify**

Run: `bun test src/lib/auth-policy.test.ts && bunx tsc --noEmit && rg "session\.role" app src`

Expected: tests/typecheck pass; `rg` returns no matches.

- [ ] **Step 6: Commit**

```bash
git add src/lib/session.ts src/lib/auth.ts src/lib/auth-policy.ts src/lib/auth-policy.test.ts app
git commit -m "feat: enforce database-backed authorization"
```

### Task 4: Login lockout and director bootstrap

**Files:**
- Create: `src/lib/login-policy.ts`
- Create: `src/lib/login-policy.test.ts`
- Create: `scripts/bootstrap-admin.ts`
- Modify: `app/api/login/route.ts`
- Modify: `app/login/LoginClient.tsx`
- Delete: `app/api/check-phone/route.ts`
- Delete: `app/api/register/route.ts`
- Modify: `app/register/page.tsx`
- Modify: `package.json`

**Interfaces:**
- Produces: `MAX_LOGIN_ATTEMPTS = 5`, `LOCKOUT_MS = 900_000`, database-backed login, `bun run bootstrap-admin`.

- [ ] **Step 1: Write failing lockout tests**

Cover `isLocked(lockedUntil, now)`, `nextFailureState(attempts, now)`, reset after success, and boundary behavior at exactly 15 minutes.

- [ ] **Step 2: Run and verify failure**

Run: `bun test src/lib/login-policy.test.ts`

- [ ] **Step 3: Implement transactional login**

Normalize phone, look up the user, always run bcrypt comparison, return generic `INVALID_CREDENTIALS`, reject inactive users, and update failure state. On the fifth failure set `lockedUntil = now + 15 minutes`; on success clear failures and save `{ userId, sessionVersion }`.

The response is:

```ts
{ role: "teacher" | "admin", mustChangePin: boolean }
```

Do not disclose `ACCOUNT_LOCKED` until valid credentials are supplied; externally, failed authentication remains generic.

- [ ] **Step 4: Implement explicit admin bootstrap**

The script validates paired bootstrap variables, normalizes the phone, hashes the PIN, and creates an admin only when that phone does not exist. If it exists, exit without changing its PIN. Add `"bootstrap-admin": "bun scripts/bootstrap-admin.ts"`.

- [ ] **Step 5: Remove enumeration and self-registration**

Login becomes one phone+PIN form and never calls `/api/check-phone`. `/register` redirects to `/login`; delete public registration handlers and remove registration links.

- [ ] **Step 6: Verify**

Run: `bun test src/lib/login-policy.test.ts && bunx tsc --noEmit && rg "api/check-phone|api/register|ADMIN_PIN" app src`

Expected: tests/typecheck pass; no runtime references remain.

- [ ] **Step 7: Commit**

```bash
git add app src scripts package.json
git commit -m "feat: secure login and admin bootstrap"
```

### Task 5: Logout and forced/self PIN change

**Files:**
- Create: `app/api/logout/route.ts`
- Create: `app/api/profile/pin/route.ts`
- Create: `src/lib/pin-policy.ts`
- Create: `src/lib/pin-policy.test.ts`
- Create: `app/change-pin/page.tsx`
- Create: `app/change-pin/change-pin-form.tsx`
- Create: `app/change-pin/page.module.scss`
- Modify: `app/api/login/route.ts`

**Interfaces:**
- Produces: `POST /api/logout`, `PATCH /api/profile/pin`, forced PIN page.

- [ ] **Step 1: Write failing PIN-policy tests**

Validate exactly four numeric digits, reject a new PIN equal to the old PIN, and verify the transition `{ mustChangePin: false, sessionVersion: old + 1 }`.

- [ ] **Step 2: Implement routes**

Both routes call `assertSameOrigin()`. Logout permits forced-PIN sessions and calls `session.destroy()`. PIN change accepts:

```ts
{ currentPin: string; newPin: string; confirmPin: string }
```

Verify current hash, hash the new PIN, update `pin`, `mustChangePin`, and `sessionVersion` atomically, then update the current cookie to the new version.

- [ ] **Step 3: Implement forced flow**

After login, redirect `mustChangePin` users to `/change-pin`. The page cannot be bypassed because `requireUser()` blocks other protected routes.

- [ ] **Step 4: Verify and commit**

Run: `bun test src/lib/pin-policy.test.ts && bunx tsc --noEmit`

```bash
git add app/api/logout app/api/profile app/change-pin src/lib/pin-policy.ts src/lib/pin-policy.test.ts app/api/login/route.ts
git commit -m "feat: add logout and secure pin changes"
```

### Task 6: Geolocation and duplicate-write hardening

**Files:**
- Modify: `src/lib/geo.ts`
- Modify: `src/lib/geo.test.ts`
- Modify: `app/api/attendance/check-in/route.ts`

**Interfaces:**
- Produces: `MAX_GEO_ACCURACY_BUFFER_M = 100`, finite-number validation, conflict-safe check-in.

- [ ] **Step 1: Add failing geo tests**

Test that `accuracy = 1_000_000` contributes only 100 metres, negative/non-finite accuracy is rejected, and non-finite coordinates are rejected.

- [ ] **Step 2: Implement the clamp and strict schema**

Use:

```ts
const accuracyBuffer = Math.min(userGeo.accuracy ?? 0, MAX_GEO_ACCURACY_BUFFER_M)
const effectiveDistanceM = Math.max(0, distanceM - accuracyBuffer)
```

Use `z.number().finite()` for all numeric geo fields. Read school geo from validated env and do not silently disable it in production.

- [ ] **Step 3: Make duplicate check-in race-safe**

Keep the unique database constraint as source of truth. Catch Prisma `P2002` from `attendance.create()` and return `409 ALREADY_CHECKED_IN` instead of `500`.

- [ ] **Step 4: Verify and commit**

Run: `bun test src/lib/geo.test.ts && bunx tsc --noEmit`

```bash
git add src/lib/geo.ts src/lib/geo.test.ts app/api/attendance/check-in/route.ts
git commit -m "fix: harden geolocation and check-in conflicts"
```

### Task 7: Foundation checkpoint

**Files:** No source changes unless verification exposes a defect.

- [ ] **Step 1: Apply migration to the development database**

Run: `bunx prisma migrate deploy`

Expected: profile-security migration applies once.

- [ ] **Step 2: Run the complete foundation verification**

Run: `bun test && bunx tsc --noEmit && bun run lint && bun run build`

Expected: all commands exit 0. If lint baseline issues remain, record them for quality plan Task 1; do not claim this checkpoint fully green.

- [ ] **Step 3: Manual smoke test**

Verify admin bootstrap, generic invalid login, five-attempt lockout, forced PIN change, logout, inactive-account denial, and strict geolocation on HTTPS/localhost.

- [ ] **Step 4: Stop on verification failure**

Do not proceed to the profiles plan while any checkpoint command or smoke scenario fails. Record the exact failing command and resolve it as a named fix before re-running this checkpoint.
