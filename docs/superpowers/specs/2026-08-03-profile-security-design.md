# Profiles and Security Foundation Design

**Date:** 2026-08-03

## Goal

Add secure personal profiles for teachers and the director, give the director controlled teacher-account management, and address the authentication and authorization weaknesses found during the project audit.

The director is represented by the existing administrative role. School coordinates, radius, and school identity remain deployment configuration and are not editable from the UI.

## Scope

### Teacher profile

The avatar opens `/profile`. The page contains:

- initials, full name, phone, role, and account status;
- read-only identity data;
- PIN change form requiring the current PIN;
- logout action.

Attendance statistics remain on the teacher dashboard and are not duplicated in the profile.

### Director profile

The director uses the same `/profile` shell with:

- full name, phone, role, and account status;
- PIN change;
- logout.

The director profile does not expose school name, school coordinates, or geofence settings.

### Teacher management

The existing admin area gains a link to `/admin/teachers`, which provides:

- search by normalized phone or full name;
- active/inactive filtering;
- teacher creation;
- navigation to `/admin/teachers/[id]`.

The teacher detail page provides:

- identity and account status;
- today's attendance state;
- 30-day attendance summary;
- weekly attendance history and geolocation status;
- editing of first name, last name, and phone;
- temporary PIN reset;
- account activation and deactivation.

Attendance records are read-only in this iteration. Users and attendance history are never physically deleted by these operations.

## Architecture

Keep the current Next.js App Router structure and add narrowly scoped modules rather than performing a full feature-directory migration.

Server pages protect routes and load initial data. Client Components are limited to forms, search/filter controls, dialogs, and copy interactions. Route handlers remain the API boundary and validate all input with Zod.

Shared server helpers provide:

- validated environment configuration;
- phone normalization;
- `requireUser()` and `requireAdmin()` authorization;
- same-origin validation for state-changing cookie-authenticated requests;
- PIN hashing and verification;
- login lockout handling;
- audit-log writes.

The session stores only the user identifier and session version. Role and active status are read from the database for protected operations.

## Data Model

Convert `User.role` to a Prisma `UserRole` enum with `TEACHER` and `ADMIN` values mapped to the existing lowercase database values. Attendance and geolocation statuses remain unchanged in this iteration to keep the migration focused.

Extend `User` with:

- `isActive Boolean @default(true)`;
- `mustChangePin Boolean @default(false)`;
- `sessionVersion Int @default(1)`;
- `failedLoginAttempts Int @default(0)`;
- `lockedUntil DateTime?`;
- `updatedAt DateTime @updatedAt`.

Add an `AuditAction` enum for the supported administrative account actions and an `AuditLog` model with:

- actor user ID;
- target user ID when applicable;
- `AuditAction` value;
- non-sensitive metadata JSON;
- timestamp.

PIN values and PIN hashes must never be stored in audit metadata or logs.

Add an index on `Attendance.date` for administrative date-range queries. Existing attendance history remains related to inactive users.

## Director Bootstrap

Direct comparison with plaintext `ADMIN_PIN` on every login is removed.

A bootstrap command reads initial director credentials from validated environment variables, hashes the PIN, and creates or safely updates the director database record. Normal login then uses the same database-backed bcrypt flow as every other user.

Bootstrap is explicit and idempotent. It does not run on every request and does not silently overwrite an existing director PIN.

## Authentication and Session Rules

- Phones are normalized before lookup or persistence.
- Login returns the same public error for unknown phones and incorrect PINs.
- A dummy bcrypt comparison is retained for unknown accounts.
- Five failed PIN attempts lock the account for 15 minutes.
- Successful login clears failed-attempt state.
- Inactive users cannot log in or use an existing session.
- Session cookies are `httpOnly`, `sameSite=lax`, secure in production, and have an explicit TTL.
- Logout destroys the session cookie.
- PIN change requires the current PIN and increments `sessionVersion`; the current successful session is updated to the new version while other sessions become invalid.
- Administrative PIN reset creates a cryptographically random temporary PIN, stores only its hash, sets `mustChangePin`, and increments `sessionVersion`, invalidating every existing session for that teacher.
- A temporary PIN is returned once to the director and is never available from later reads.
- A user with `mustChangePin` may access only the forced PIN-change flow, profile identity endpoint, and logout.
- State-changing endpoints validate the request Origin against the configured application origin.

## Registration Policy

Public self-registration is disabled. Teachers are created by the director.

The public phone-availability endpoint is removed or made inaccessible so it cannot be used for phone-number enumeration. The login UI submits phone and PIN directly and does not reveal whether an account exists.

## API Surface

Planned endpoints:

- `GET /api/profile`
- `PATCH /api/profile/pin`
- `POST /api/logout`
- `GET /api/admin/teachers`
- `POST /api/admin/teachers`
- `GET /api/admin/teachers/[id]`
- `PATCH /api/admin/teachers/[id]`
- `POST /api/admin/teachers/[id]/reset-pin`
- `POST /api/admin/teachers/[id]/activate`
- `POST /api/admin/teachers/[id]/deactivate`
- `GET /api/admin/teachers/[id]/attendance`

API errors use a stable envelope:

```json
{
  "error": {
    "code": "INVALID_CURRENT_PIN",
    "message": "Текущий PIN указан неверно"
  }
}
```

Expected codes include `UNAUTHORIZED`, `FORBIDDEN`, `ACCOUNT_INACTIVE`, `ACCOUNT_LOCKED`, `PIN_CHANGE_REQUIRED`, `INVALID_CURRENT_PIN`, `PHONE_CONFLICT`, `VALIDATION_ERROR`, and `NOT_FOUND`.

OpenAPI documents successful and error responses and is regenerated as part of verification.

## UI Behavior

The selected visual direction is the compact profile layout (option B): a focused identity card plus a security section, without duplicated attendance statistics.

Teacher-management destructive actions require confirmation. Deactivation explains that login is blocked but history is retained. Temporary PIN dialogs make the one-time nature explicit and provide a copy button.

All new user-facing text is available in Russian and Kyrgyz. Loading, empty, validation, permission, and server-error states are explicit.

## Geolocation Hardening

Browser coordinates remain a deterrent rather than trustworthy proof of physical presence. The server remains the enforcement point.

- Clamp the accuracy buffer to a named safe maximum.
- Reject non-finite and anomalous coordinate/accuracy values.
- Validate school coordinates and radius at startup in production.
- Missing production geofence configuration fails deployment/startup rather than silently disabling enforcement.

## Quality and Operations

Add package scripts for tests, type checking, and an aggregate check. Add GitHub Actions that run Prisma generation, type checking, linting, tests, generated-API drift checks, and production build.

Resolve existing ESLint errors touched by the verified baseline. Update README with environment variables, database setup, migrations, director bootstrap, cron setup, and deployment instructions. Add a secret-free `.env.example`.

Fix the PWA manifest by adding valid icons or removing invalid icon entries. React Query Devtools must not be exposed in production. Remove dependencies that remain unused after implementation rather than introducing a second styling or state-management system.

## Testing

Tests cover:

- phone normalization;
- login success, generic failures, lockout, inactive users, and temporary PIN flow;
- session-version invalidation;
- own-profile access and current-PIN verification;
- teacher/admin authorization boundaries;
- teacher creation, update, reset, activate, and deactivate operations;
- audit entries without sensitive data;
- geolocation accuracy clamping and invalid inputs;
- concurrent teacher creation and duplicate check-in conflict behavior;
- profile and admin teacher-management user flows;
- Russian and Kyrgyz labels for new screens.

Final verification includes unit/API tests, type checking, linting, generated-client consistency, production build, dependency/security audit, and a manual browser smoke test.

## Explicit Non-Goals

- Teachers cannot edit their name or phone.
- Attendance cannot be manually edited.
- School/geofence settings are not editable in the UI.
- No user or attendance hard deletion.
- No microservices, Redux, Kubernetes, or speculative repository layers.
- No claim that browser geolocation prevents deliberate spoofing.

## Acceptance Criteria

1. Teachers can view their identity, change PIN securely, and log out.
2. Directors can use the same personal security profile.
3. Directors can create, inspect, update, reset, activate, and deactivate teachers.
4. Teacher attendance details and statistics are visible only to directors under `/admin/teachers/[id]`.
5. Public registration and phone enumeration are unavailable.
6. Inactive and stale-session users cannot access protected functionality.
7. PINs and PIN hashes never appear in normal API reads or logs.
8. Role boundaries are enforced server-side and covered by tests.
9. Required automated checks pass before merge.
