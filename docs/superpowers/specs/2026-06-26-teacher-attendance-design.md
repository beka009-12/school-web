# Teacher Attendance App — Demo Design Spec

**Date:** 2026-06-26  
**Status:** Approved

---

## 1. Overview

PWA web application for teacher attendance tracking. Teachers mark arrival/departure on their personal phones. The system calculates worked time and shows a calendar and weekly chart. Admins (principal/vice-principal) see a weekly table exportable to Excel.

**Demo scope:** No GPS, no PIN, no schedule. Deliberately scoped.

---

## 2. Stack

| Category | Package |
|---|---|
| Framework | Next.js 16 (App Router) |
| Styles | SCSS modules + CSS variables |
| Animations | `motion/react` |
| ORM | Prisma + Supabase Postgres |
| Server state | TanStack Query + Orval (generated hooks) |
| Client state | Zustand |
| Validation | Zod |
| Session | iron-session (httpOnly cookie) |
| Dates | date-fns + date-fns-tz (timezone: Asia/Bishkek) |
| Charts | recharts |
| Table | @tanstack/react-table |
| i18n | next-intl (RU + KY, no URL prefix, stored in cookie) |

---

## 3. Project Structure

```
app/
├── (site)/
│   ├── (home)/page.tsx          ← teacher dashboard + modals
│   └── admin/page.tsx           ← admin: weekly table
├── api/
│   ├── docs/route.ts            ← serves openapi.json for Orval
│   ├── register/route.ts        ← POST
│   ├── login/route.ts           ← POST
│   ├── attendance/
│   │   ├── today/route.ts       ← GET
│   │   ├── check-in/route.ts    ← POST
│   │   └── check-out/route.ts   ← POST
│   ├── stats/route.ts           ← GET
│   ├── admin/week/route.ts      ← GET (admin only)
│   └── cron/auto-close/route.ts ← POST (Vercel Cron 18:00)
src/
├── api/
│   ├── generated/               ← Orval output (hooks + types)
│   └── index.ts                 ← customInstance for Orval
├── components/
│   ├── modals/
│   │   ├── registration-modal/
│   │   ├── check-in-modal/
│   │   └── check-out-modal/
│   ├── dashboard/
│   │   ├── stats-cards/
│   │   ├── attendance-calendar/
│   │   └── week-chart/
│   └── admin/
│       ├── week-table/
│       └── copy-button/
├── lib/
│   ├── motion-tokens.ts         ← motionTokens + springs
│   ├── motion-config.ts         ← shouldAnimate(), isLowEnd()
│   ├── session.ts               ← iron-session config
│   └── prisma.ts                ← Prisma client singleton
├── hooks/
│   └── use-reduced-motion.ts
├── stores/
│   └── ui-store.ts              ← modal open/close state
├── i18n/
│   ├── ru.json
│   └── ky.json
└── styles/
    ├── _variables.scss          ← CSS variables
    ├── _reset.scss
    └── _typography.scss
openapi.json                     ← handwritten OpenAPI 3.0 spec
```

---

## 4. Data Model (Prisma)

```prisma
model User {
  id         String       @id @default(cuid())
  phone      String       @unique
  firstName  String
  lastName   String
  pin        String?
  role       String       @default("teacher")  // teacher | admin
  createdAt  DateTime     @default(now())
  attendance Attendance[]
}

model Attendance {
  id            String    @id @default(cuid())
  userId        String
  date          DateTime  @db.Date
  checkInAt     DateTime?
  checkOutAt    DateTime?
  workedMinutes Int?
  status        String    @default("open")  // open | ok | short | no_checkout
  user          User      @relation(fields: [userId], references: [id])

  @@unique([userId, date])
}
```

**Supabase connection:** pooled URL (port 6543, pgbouncer) for runtime, direct URL (port 5432) for migrations only. Both in `.env`.

---

## 5. API Endpoints

All inputs validated with Zod. All routes check iron-session for `userId`.

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/register` | — | phone + firstName + lastName → create User + set session |
| POST | `/api/login` | — | phone → find User + set session |
| GET | `/api/attendance/today` | user | record for today (determines modal state) |
| POST | `/api/attendance/check-in` | user | create record, `checkInAt = now()` |
| POST | `/api/attendance/check-out` | user | set `checkOutAt`, compute `workedMinutes`, set status |
| GET | `/api/stats` | user | calendar data + weekly chart data |
| GET | `/api/admin/week` | admin | teachers × days matrix with worked hours |
| POST | `/api/cron/auto-close` | cron secret | close open records → status `no_checkout` |

---

## 6. Orval Integration

`orval.config.ts` reads from `./openapi.json` (static file, not a running server).

```ts
module.exports = {
  "school-api": {
    input: "./openapi.json",
    output: {
      mode: "tags-split",
      target: "./src/api/generated/endpoints",
      schemas: "./src/api/generated/models",
      client: "react-query",
      httpClient: "axios",
      override: {
        mutator: {
          path: "./src/api/index.ts",
          name: "customInstance",
        },
      },
    },
  },
};
```

`src/api/index.ts` exports `customInstance` — an Axios instance with base URL `/` (same origin, no CORS).

---

## 7. Key Business Logic

### Day state machine
```
no record       → show "Check In" modal
checkInAt only  → show "Check Out" modal
both timestamps → day closed, show summary
```
Source of truth is always the database. Page refresh never corrupts state.

### Worked time calculation (server only)
```ts
workedMinutes = differenceInMinutes(checkOutAt, checkInAt)
status = workedMinutes < 360 ? "short" : "ok"
```

### Forgot to check out (cron at 18:00 Asia/Bishkek)
Open records get `status = "no_checkout"`, `workedMinutes` left null.
Cron endpoint validates `Authorization: Bearer <CRON_SECRET>` header, returns 401 otherwise.

### Session
`iron-session` stores `{ userId, role }` in an httpOnly cookie named `school_session`.
Admin routes check `role === "admin"` and return 403 otherwise. The `/admin` page server-side redirects to `/` if session is missing or role is not `admin`.

---

## 8. UI Design System

### Color palette (CSS variables)
```scss
--color-bg:       #FFFFFF
--color-surface:  #F8FAFC
--color-border:   #E2E8F0
--color-text:     #0F172A
--color-muted:    #64748B
--color-accent:   #3730A3   // indigo — primary actions
--color-success:  #059669   // green — checked in
--color-warning:  #D97706   // amber — short day
--color-error:    #DC2626   // red — errors / no checkout
```

### Typography
Single font: **Manrope** (Google Fonts). Weights: 400 / 500 / 600 / 700.

### Motion rules
- Library: `motion/react` only
- Tokens: `src/lib/motion-tokens.ts` (motionTokens + springs)
- Gate: `motionConfig.shouldAnimate()` — disabled on low-end devices and reduced-motion preference
- Modals: `scale 0.95→1 + opacity`, `AnimatePresence mode="wait"`
- Stats cards: stagger `0.06s` on enter
- Buttons: `whileTap scale: 0.97`
- No layout property animations (no width/height)

### Screens
1. **Teacher page (`/`):**
   - Header: app name + language switcher (RU/KY)
   - Modal auto-opens based on day state
   - Dashboard: 5 stat cards, monthly calendar, weekly bar chart

2. **Admin page (`/admin`):**
   - Protected: `role === "admin"` check
   - Week switcher (prev/next)
   - `@tanstack/react-table` table: rows = teachers, columns = Mon–Sun + Total
   - "Copy data" button → TSV to clipboard

---

## 9. i18n

`next-intl` without URL prefix. Language stored in cookie `NEXT_LOCALE`.
Header language switcher toggles between `ru` and `ky`.

Namespaces: `common`, `modals`, `dashboard`, `admin`.

---

## 10. PWA

`manifest.json` in `/public` with app name, icons, `display: standalone`.
No service worker in demo (optional for v1).

---

## 11. Environment Variables

```
DATABASE_URL=          # Supabase pooled (port 6543)
DIRECT_URL=            # Supabase direct (port 5432, migrations only)
SESSION_SECRET=        # 32+ char random string for iron-session
CRON_SECRET=           # secret header for /api/cron/auto-close
NEXT_PUBLIC_APP_URL=   # e.g. https://school-app.vercel.app
```

---

## 12. Out of Scope (Demo)

- GPS presence verification
- PIN authentication
- Schedule / shift templates
- Full vice-principal cabinet (edit records)
- School calendar (holidays, vacations)
- Excused absences (sick leave, vacation)
- Streak calculation against expected days

---

## 13. Implementation Order

1. Setup: install packages, Prisma init, Supabase connection, `.env`, SCSS globals, motion tokens
2. Data model: Prisma schema, first migration
3. Session: iron-session config, register/login API routes
4. Attendance API: today, check-in, check-out (with time calc), stats
5. Orval: write `openapi.json`, update `orval.config.ts`, run `generate-api`
6. i18n: next-intl setup, RU + KY translation files
7. Frontend foundation: SCSS variables, Layout, Provider updates, Zustand store
8. Modals: registration, check-in, check-out (with motion)
9. Dashboard: stat cards (stagger), calendar, week chart
10. Admin page: week table, copy button
11. Cron: auto-close endpoint
12. PWA manifest
13. Polish: toasts, loading skeletons, error states
