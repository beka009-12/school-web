# Profiles and Teacher Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add compact personal profiles for teachers/directors and secure director-only teacher creation, detail, editing, PIN reset, activation, and attendance viewing.

**Architecture:** Build on `requireUser()`, `requireAdmin()`, versioned sessions, and audit models from the auth-security plan. Keep protected pages server-rendered and isolate mutations in small Client Components backed by validated route handlers.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Prisma/PostgreSQL, TanStack Query, Axios, next-intl, SCSS modules, Zod, Bun test.

## Global Constraints

- Execute `2026-08-03-auth-security-foundation.md` first.
- `/profile` contains identity, PIN change, and logout only; no attendance statistics.
- Attendance details are visible only to directors under `/admin/teachers/[id]`.
- Teachers cannot edit their own name or phone.
- Director actions never hard-delete users or attendance.
- Temporary PIN is returned once, copied explicitly, never logged, and never returned by reads.
- New filenames use kebab-case and all new text exists in Russian and Kyrgyz.

---

### Task 1: Profile read model and API

**Files:**
- Create: `src/features/profile/profile-types.ts`
- Create: `src/features/profile/profile-service.ts`
- Create: `app/api/profile/route.ts`
- Modify: `src/api/use-me.ts`
- Modify: `app/api/me/route.ts`
- Test: `src/features/profile/profile-service.test.ts`

**Interfaces:**
- Consumes: `requireUser({ allowPinChangeRequired?: boolean })`.
- Produces: `ProfileResponse`, `getProfile(userId)`, `GET /api/profile`.

- [ ] **Step 1: Write the failing profile projection test**

```ts
expect(toProfileResponse({
  id: "u1", phone: "+996700123456", firstName: "Айгуль",
  lastName: "Касымова", role: "TEACHER", isActive: true,
  mustChangePin: false,
})).toEqual({
  user: {
    id: "u1", phone: "+996700123456", firstName: "Айгуль",
    lastName: "Касымова", role: "teacher", isActive: true,
    mustChangePin: false,
  },
})
```

- [ ] **Step 2: Implement read model and route**

`ProfileResponse` exposes only the fields in the test. It never exposes `pin`, lockout counters, or session version. Make `/api/me` delegate to the same projection during compatibility, and point `useMe()` to `/api/profile`.

- [ ] **Step 3: Verify and commit**

Run: `bun test src/features/profile/profile-service.test.ts && bunx tsc --noEmit`

```bash
git add src/features/profile app/api/profile/route.ts app/api/me/route.ts src/api/use-me.ts
git commit -m "feat: add secure profile read model"
```

### Task 2: Compact personal profile UI

**Files:**
- Create: `app/profile/page.tsx`
- Create: `app/profile/profile-client.tsx`
- Create: `app/profile/page.module.scss`
- Create: `src/components/profile/profile-card/profile-card.tsx`
- Create: `src/components/profile/profile-card/profile-card.module.scss`
- Create: `src/components/profile/change-pin-form/change-pin-form.tsx`
- Create: `src/components/profile/change-pin-form/change-pin-form.module.scss`
- Modify: `src/components/layout/profile-hero/ProfileHero.tsx`
- Modify: `src/components/layout/profile-hero/ProfileHero.module.scss`
- Modify: `app/admin/AdminClient.tsx`
- Modify: `app/admin/page.module.scss`
- Modify: `src/i18n/ru.json`
- Modify: `src/i18n/ky.json`

**Interfaces:**
- Consumes: `ProfileResponse`, `PATCH /api/profile/pin`, `POST /api/logout`.
- Produces: `/profile` UI and avatar navigation for both roles.

- [ ] **Step 1: Add translation keys**

Add matching `profile` keys in both locales: `title`, `teacherRole`, `directorRole`, `phone`, `active`, `changePin`, `currentPin`, `newPin`, `confirmPin`, `pinChanged`, `logout`, `logoutConfirm`, and stable API-code messages.

- [ ] **Step 2: Implement the server page**

Call `requireUser({ allowPinChangeRequired: true })`; redirect forced-change users to `/change-pin`; pass the safe profile projection to `profile-client.tsx`.

- [ ] **Step 3: Implement selected layout B**

Render a compact identity card and separate security panel. The PIN form requires current/new/confirm values. Logout posts to `/api/logout`, clears React Query cache, and uses `router.replace("/login")`.

- [ ] **Step 4: Make avatars links**

Use `next/link` around teacher and admin avatars with an accessible profile label. Do not attach navigation to a non-interactive `div`.

- [ ] **Step 5: Verify and commit**

Run: `bunx tsc --noEmit && bun run lint`

```bash
git add app/profile src/components/profile src/components/layout/profile-hero app/admin src/i18n
git commit -m "feat: add teacher and director profiles"
```

### Task 3: Teacher-management service and validation

**Files:**
- Create: `src/features/admin-teachers/teacher-schemas.ts`
- Create: `src/features/admin-teachers/teacher-types.ts`
- Create: `src/features/admin-teachers/teacher-service.ts`
- Create: `src/features/admin-teachers/teacher-policy.ts`
- Create: `src/features/admin-teachers/teacher-policy.test.ts`

**Interfaces:**
- Produces: `listTeachers`, `createTeacher`, `getTeacherDetail`, `updateTeacher`, `resetTeacherPin`, `setTeacherActive`.

- [ ] **Step 1: Write failing validation/policy tests**

Cover normalized Kyrgyz phone validation, trimmed names (1–50 chars), random four-digit temporary PIN shape, refusal to target an `ADMIN`, and metadata sanitization:

```ts
expect(sanitizeAuditMetadata({ firstName: "A", pin: "1234", pinHash: "hash" }))
  .toEqual({ firstName: "A" })
```

- [ ] **Step 2: Implement schemas and policy**

Define:

```ts
export const teacherInputSchema = z.object({
  phone: kyrgyzPhoneSchema,
  firstName: z.string().trim().min(1).max(50),
  lastName: z.string().trim().min(1).max(50),
})
```

Generate temporary PIN with `crypto.randomInt(0, 10_000).toString().padStart(4, "0")`.

- [ ] **Step 3: Implement transactional service methods**

Every mutation runs in `prisma.$transaction`, modifies only `TEACHER` users, and creates the matching `AuditLog`. Creation/reset hashes the PIN before persistence. Update catches unique-phone conflicts. Deactivation increments `sessionVersion`; activation does not restore prior sessions. Return safe DTOs only.

- [ ] **Step 4: Verify and commit**

Run: `bun test src/features/admin-teachers/teacher-policy.test.ts && bunx tsc --noEmit`

```bash
git add src/features/admin-teachers
git commit -m "feat: add audited teacher management service"
```

### Task 4: Director-only teacher APIs

**Files:**
- Create: `app/api/admin/teachers/route.ts`
- Create: `app/api/admin/teachers/[id]/route.ts`
- Create: `app/api/admin/teachers/[id]/reset-pin/route.ts`
- Create: `app/api/admin/teachers/[id]/activate/route.ts`
- Create: `app/api/admin/teachers/[id]/deactivate/route.ts`
- Create: `app/api/admin/teachers/[id]/attendance/route.ts`

**Interfaces:**
- Consumes: services from Task 3, `requireAdmin()`, `assertSameOrigin()`.
- Produces: director teacher-management HTTP API.

- [ ] **Step 1: Implement collection handlers**

`GET` validates `{ query, status, cursor }`; return `{ items, nextCursor }` with a default limit of 25 and maximum 50. `POST` validates teacher identity, creates a teacher, and returns `{ teacher, temporaryPin }` with status 201.

- [ ] **Step 2: Implement detail/update handlers**

`GET` returns safe identity/status/today summary. `PATCH` updates only `firstName`, `lastName`, and `phone`. Convert service conflicts to `409 PHONE_CONFLICT`.

- [ ] **Step 3: Implement account-action handlers**

Reset returns `{ temporaryPin }` once. Activate/deactivate return the updated safe teacher DTO. All POST/PATCH handlers validate same origin.

- [ ] **Step 4: Implement attendance read endpoint**

Validate ISO `from`/`to`, cap the range at 93 days, and select date, times, worked minutes, attendance status, geo status/distance/accuracy. Never return raw latitude/longitude in this director UI endpoint.

- [ ] **Step 5: Verify and commit**

Run: `bunx tsc --noEmit && bun run lint`

```bash
git add app/api/admin/teachers
git commit -m "feat: add director teacher management api"
```

### Task 5: Teacher list page

**Files:**
- Create: `app/admin/teachers/page.tsx`
- Create: `app/admin/teachers/teachers-client.tsx`
- Create: `app/admin/teachers/page.module.scss`
- Create: `src/components/admin/teacher-form/teacher-form.tsx`
- Create: `src/components/admin/teacher-form/teacher-form.module.scss`
- Create: `src/components/admin/temporary-pin-dialog/temporary-pin-dialog.tsx`
- Create: `src/components/admin/temporary-pin-dialog/temporary-pin-dialog.module.scss`
- Modify: `app/admin/AdminClient.tsx`
- Modify: `src/i18n/ru.json`
- Modify: `src/i18n/ky.json`

**Interfaces:**
- Consumes: collection API from Task 4.
- Produces: searchable/filterable `/admin/teachers` and create flow.

- [ ] **Step 1: Add localized list/form/dialog text**

Include search placeholder, active filters, empty state, create labels, phone conflict, temporary-PIN warning, copy confirmation, and load error in both locales.

- [ ] **Step 2: Implement protected server page and list client**

The page calls `requireAdmin()`. The client debounces search by 300 ms, keeps status in URL search params, handles loading/error/empty states, and links each row to `/admin/teachers/{id}`.

- [ ] **Step 3: Implement create and one-time PIN flow**

After successful creation, invalidate teacher queries and show the temporary PIN dialog. Closing the dialog destroys the value in component state. Clipboard failure shows selectable text and an explicit error.

- [ ] **Step 4: Add admin navigation and verify**

Add a visible `Учителя`/`Мугалимдер` link from `/admin`.

Run: `bunx tsc --noEmit && bun run lint`

- [ ] **Step 5: Commit**

```bash
git add app/admin/teachers src/components/admin app/admin/AdminClient.tsx src/i18n
git commit -m "feat: add director teacher list"
```

### Task 6: Director teacher detail page

**Files:**
- Create: `app/admin/teachers/[id]/page.tsx`
- Create: `app/admin/teachers/[id]/teacher-detail-client.tsx`
- Create: `app/admin/teachers/[id]/page.module.scss`
- Create: `src/components/admin/teacher-attendance/teacher-attendance.tsx`
- Create: `src/components/admin/teacher-attendance/teacher-attendance.module.scss`
- Modify: `src/i18n/ru.json`
- Modify: `src/i18n/ky.json`

**Interfaces:**
- Consumes: detail/action/attendance APIs from Task 4.
- Produces: `/admin/teachers/[id]` with read-only attendance and account management.

- [ ] **Step 1: Implement protected detail shell**

Call `requireAdmin()` before rendering. Show identity, active status, today's state, and 30-day summary. Return `notFound()` for missing/non-teacher IDs.

- [ ] **Step 2: Implement weekly attendance history**

Render dates, check-in/out, worked time, status, and geo indicators. Do not provide edit controls for attendance. Week navigation cannot request more than 93 days per API call.

- [ ] **Step 3: Implement identity edit and account actions**

Use confirmation dialogs for deactivate and reset PIN. Clearly state that deactivation retains history. Reuse the one-time PIN dialog. Prevent double submissions and surface stable error codes.

- [ ] **Step 4: Verify and commit**

Run: `bunx tsc --noEmit && bun run lint`

```bash
git add app/admin/teachers/[id] src/components/admin/teacher-attendance src/i18n
git commit -m "feat: add director teacher detail page"
```

### Task 7: OpenAPI and generated client synchronization

**Files:**
- Modify: `openapi.json`
- Regenerate: `src/api/generated/endpoints/**`
- Regenerate: `src/api/generated/models/**`

**Interfaces:**
- Produces: generated hooks/types matching profile and teacher APIs and stable error envelopes.

- [ ] **Step 1: Update OpenAPI**

Document profile, logout, PIN change, teacher management, attendance range, all request bodies, one-time temporary PIN responses, and `400/401/403/404/409/423` error responses. Remove public register/check-phone operations.

- [ ] **Step 2: Regenerate and replace client API calls**

Run: `bun run generate-api`

Use generated client hooks for every profile and admin-teacher Client Component read/mutation. Keep direct Prisma/service calls in Server Components and route handlers; remove manual Axios calls for these endpoints.

- [ ] **Step 3: Verify no generation drift**

Run: `bun run generate-api && git diff --exit-code src/api/generated`

Expected: second generation creates no diff.

- [ ] **Step 4: Commit**

```bash
git add openapi.json src/api/generated app src/components
git commit -m "docs: synchronize profile api contract"
```

### Task 8: Profiles checkpoint

**Files:** No planned source changes.

- [ ] **Step 1: Run automated verification**

Run: `bun test && bunx tsc --noEmit && bun run lint && bun run build`

Expected: all commands exit 0.

- [ ] **Step 2: Run role-boundary smoke tests**

Verify teacher `/profile`, director `/profile`, teacher denial from every `/admin/teachers` page/API, create/edit/reset/deactivate/activate, stale-session rejection, one-time PIN destruction, forced PIN change, and Russian/Kyrgyz copy.

- [ ] **Step 3: Confirm attendance remains read-only**

Inspect routes and UI: no attendance PATCH/DELETE endpoint or editing control exists.
