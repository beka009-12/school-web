# PIN Authentication Design

**Goal:** Replace phone-only login with phone + 4-digit PIN to prevent teachers from marking attendance for each other.

**Date:** 2026-06-30

---

## Problem

Current login requires only a phone number. Anyone who knows a colleague's number can log in as them and mark their attendance.

## Solution

Add a 4-digit PIN to every account. Login requires phone + PIN. PIN is set during registration.

---

## Routes

| URL | Description | Guard |
|---|---|---|
| `/login` | Login page | Redirect to `/` if already authed |
| `/register` | 2-step registration | Redirect to `/` if already authed |
| `/` | Teacher dashboard | Redirect to `/login` if not authed |
| `/admin` | Admin panel | Redirect to `/login` if not authed + role check |

---

## Login Flow (`/login`)

1. User enters phone + 4-digit PIN
2. `POST /api/login` with `{ phone, pin }`
3. Server checks:
   - If `phone === ADMIN_PHONE` (env) AND `pin === ADMIN_PIN` (env): upsert admin user in DB with `role: "admin"`, create session
   - Otherwise: find user by phone, verify PIN with `bcrypt.compare`, create session
4. On success: redirect to `/` (teacher) or `/admin` (admin)
5. On failure: show error inline

---

## Registration Flow (`/register`)

### Step 1 — Identity
Fields: phone, firstName, lastName. Data stored in React state only — no API call yet.

### Step 2 — PIN setup
- Two PIN inputs: "Придумайте PIN" + "Повторите PIN"
- Client validates both match before submitting
- On match: `POST /api/register` with `{ phone, firstName, lastName, pin }`
- Server hashes PIN with `bcrypt` (rounds: 10), creates user, creates session
- Redirect to `/`

---

## PIN Storage

| Account type | Storage | Comparison |
|---|---|---|
| Teacher | `bcrypt` hash in `User.pin` (DB) | `bcrypt.compare` at login |
| Admin | Plain text in `ADMIN_PHONE` / `ADMIN_PIN` env vars | Direct string equality |

`User.pin` field already exists in Prisma schema as `String?`.

---

## Environment Variables

```env
ADMIN_PHONE=+996700000000   # admin's phone number
ADMIN_PIN=1234              # admin's PIN (plain, set by school management)
```

---

## API Changes

### `POST /api/register`
- **Add:** `pin: z.string().length(4).regex(/^\d{4}$/)` to Zod schema
- Hash PIN with `bcrypt` before saving
- Create session after user creation

### `POST /api/login`
- **Add:** `pin: z.string().length(4)` to Zod schema
- Admin path: env var comparison
- Teacher path: `bcrypt.compare(pin, user.pin)`
- Return 401 on wrong PIN

---

## UI Components

### `PinInput` (`src/components/ui/pin-input/`)
- 4 individual single-digit input boxes
- Auto-advance to next box on digit entry
- Backspace returns to previous box
- Numbers only, masked display (●)
- Accessible: single `role="group"` wrapper

### `/login` page
- Logo + app name at top
- Phone field
- PinInput component
- Submit button
- Link: "Нет аккаунта? → /register"

### `/register` page
- Step indicator (1 / 2)
- Step 1: phone + firstName + lastName + "Далее"
- Step 2: two PinInput fields + "Зарегистрироваться"
- Back link on step 2 to return to step 1

---

## Data Cleanup

Before deploying: clear `User` and `Attendance` tables so existing accounts without PINs are removed. All users re-register through `/register`.

```sql
TRUNCATE "Attendance", "User" RESTART IDENTITY CASCADE;
```

---

## What's Removed

- `RegistrationModal` component — deleted
- `useUIStore` modal type `"registration"` — removed
- `page.tsx` auth redirect logic → now uses `router.push('/login')` on 401
