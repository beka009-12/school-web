# Teacher Attendance App — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a demo PWA for teacher attendance tracking — check-in/check-out modals, teacher dashboard with calendar and weekly chart, admin weekly table with copy-to-clipboard.

**Architecture:** Next.js 16 App Router. API routes as backend (no separate server). Prisma + Supabase Postgres. iron-session in httpOnly cookie. TanStack Query + Orval for typed API client generated from a static `openapi.json`. SCSS modules for styles. `motion/react` for animations, gated by `motionConfig.shouldAnimate()` on low-end devices.

**Tech Stack:** Next.js 16, Prisma, Supabase, TanStack Query v5, Orval, Zustand, iron-session v8, date-fns + date-fns-tz, recharts, @tanstack/react-table, next-intl, motion/react, SCSS modules, Zod, Axios

**Spec:** `docs/superpowers/specs/2026-06-26-teacher-attendance-design.md`

---

## File Map

```
app/
├── (site)/(home)/page.tsx              ← teacher page (wires modals + dashboard)
├── admin/page.tsx                      ← admin page (server-side role check → redirect)
├── api/
│   ├── register/route.ts
│   ├── login/route.ts
│   ├── attendance/today/route.ts
│   ├── attendance/check-in/route.ts
│   ├── attendance/check-out/route.ts
│   ├── stats/route.ts
│   ├── admin/week/route.ts
│   └── cron/auto-close/route.ts
├── layout.tsx                          ← add next-intl NextIntlClientProvider
└── layout.c.tsx                        ← add IntlProvider wrapper

src/
├── api/
│   ├── index.ts                        ← Orval customInstance (axios)
│   └── generated/                      ← Orval output (do not edit)
├── components/
│   ├── modals/
│   │   ├── registration-modal/
│   │   │   ├── RegistrationModal.tsx
│   │   │   └── RegistrationModal.module.scss
│   │   ├── check-in-modal/
│   │   │   ├── CheckInModal.tsx
│   │   │   └── CheckInModal.module.scss
│   │   └── check-out-modal/
│   │       ├── CheckOutModal.tsx
│   │       └── CheckOutModal.module.scss
│   ├── dashboard/
│   │   ├── stats-cards/
│   │   │   ├── StatsCards.tsx
│   │   │   └── StatsCards.module.scss
│   │   ├── attendance-calendar/
│   │   │   ├── AttendanceCalendar.tsx
│   │   │   └── AttendanceCalendar.module.scss
│   │   └── week-chart/
│   │       ├── WeekChart.tsx
│   │       └── WeekChart.module.scss
│   ├── admin/
│   │   ├── week-table/
│   │   │   ├── WeekTable.tsx
│   │   │   └── WeekTable.module.scss
│   │   └── copy-button/
│   │       ├── CopyButton.tsx
│   │       └── CopyButton.module.scss
│   └── ui/
│       ├── modal-overlay/
│       │   ├── ModalOverlay.tsx
│       │   └── ModalOverlay.module.scss
│       └── skeleton/
│           ├── Skeleton.tsx
│           └── Skeleton.module.scss
├── hooks/
│   └── use-reduced-motion.ts
├── lib/
│   ├── motion-tokens.ts
│   ├── motion-config.ts
│   ├── prisma.ts
│   └── session.ts
├── stores/
│   └── ui-store.ts
├── i18n/
│   ├── ru.json
│   └── ky.json
├── provider/
│   └── Provider.tsx                    ← fix QueryClient init bug
└── styles/
    ├── _variables.scss
    ├── _reset.scss
    └── _typography.scss

prisma/
└── schema.prisma
openapi.json                            ← handwritten OpenAPI 3.0 spec
orval.config.ts                         ← update input to ./openapi.json
.env                                    ← DATABASE_URL, DIRECT_URL, SESSION_SECRET, CRON_SECRET
```

---

## Task 1: Install dependencies

**Files:**
- Modify: `package.json` (via bun add)

- [ ] **Step 1: Install runtime dependencies**

```bash
bun add motion prisma @prisma/client zustand iron-session date-fns date-fns-tz recharts @tanstack/react-table next-intl zod axios sass orval
```

- [ ] **Step 2: Install dev dependencies**

```bash
bun add -d @types/node
```

- [ ] **Step 3: Verify installs**

```bash
bun run dev
```
Expected: dev server starts without errors on `http://localhost:3000`

- [ ] **Step 4: Commit**

```bash
git init && git add package.json bun.lock
git commit -m "chore: install runtime and dev dependencies"
```

---

## Task 2: Environment variables

**Files:**
- Create: `.env`
- Modify: `.gitignore`

- [ ] **Step 1: Create .env file**

```bash
cat > .env << 'EOF'
# Supabase — pooled connection (port 6543) for runtime
DATABASE_URL="postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres?pgbouncer=true"

# Supabase — direct connection (port 5432) for migrations only
DIRECT_URL="postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:5432/postgres"

# iron-session secret — minimum 32 chars
SESSION_SECRET="replace-this-with-32-plus-random-chars-please"

# Cron endpoint protection
CRON_SECRET="replace-with-random-secret"
EOF
```

- [ ] **Step 2: Ensure .gitignore has .env**

Check `.gitignore` contains `.env`. If not, add it:

```bash
echo ".env" >> .gitignore
echo ".env.local" >> .gitignore
```

- [ ] **Step 3: Commit**

```bash
git add .gitignore
git commit -m "chore: add env template and update gitignore"
```

---

## Task 3: Prisma schema + Supabase connection

**Files:**
- Create: `prisma/schema.prisma`

- [ ] **Step 1: Initialize Prisma**

```bash
bunx prisma init --datasource-provider postgresql
```

This creates `prisma/schema.prisma` and updates `.env` (check it didn't overwrite your values).

- [ ] **Step 2: Replace schema.prisma content**

```prisma
// prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

model User {
  id         String       @id @default(cuid())
  phone      String       @unique
  firstName  String
  lastName   String
  pin        String?
  role       String       @default("teacher")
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
  status        String    @default("open")
  user          User      @relation(fields: [userId], references: [id])

  @@unique([userId, date])
}
```

- [ ] **Step 3: Commit**

```bash
git add prisma/schema.prisma
git commit -m "feat: add prisma schema with User and Attendance models"
```

---

## Task 4: Run first Prisma migration

**Files:**
- Create: `prisma/migrations/` (auto-generated)

- [ ] **Step 1: Create and apply migration**

```bash
bunx prisma migrate dev --name init
```

Expected output: `Your database is now in sync with your schema.`

- [ ] **Step 2: Generate Prisma client**

```bash
bunx prisma generate
```

- [ ] **Step 3: Commit**

```bash
git add prisma/migrations/
git commit -m "feat: initial database migration"
```

---

## Task 5: Prisma singleton + iron-session config

**Files:**
- Create: `src/lib/prisma.ts`
- Create: `src/lib/session.ts`

- [ ] **Step 1: Create Prisma singleton**

```typescript
// src/lib/prisma.ts
import { PrismaClient } from "@prisma/client"

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

export const prisma = globalForPrisma.prisma ?? new PrismaClient()

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma
```

- [ ] **Step 2: Create session config**

```typescript
// src/lib/session.ts
import { getIronSession } from "iron-session"
import { cookies } from "next/headers"

export interface SessionData {
  userId: string
  role: string
}

const sessionOptions = {
  cookieName: "school_session",
  password: process.env.SESSION_SECRET!,
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax" as const,
  },
}

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions)
}
```

- [ ] **Step 3: Commit**

```bash
git add src/lib/prisma.ts src/lib/session.ts
git commit -m "feat: add prisma singleton and iron-session config"
```

---

## Task 6: SCSS foundation

**Files:**
- Create: `src/styles/_variables.scss`
- Create: `src/styles/_reset.scss`
- Create: `src/styles/_typography.scss`
- Modify: `app/globals.css` → rename and replace with `app/globals.scss`

- [ ] **Step 1: Create _variables.scss**

```scss
// src/styles/_variables.scss
:root {
  --color-bg:       #FFFFFF;
  --color-surface:  #F8FAFC;
  --color-border:   #E2E8F0;
  --color-text:     #0F172A;
  --color-muted:    #64748B;
  --color-accent:   #3730A3;
  --color-accent-hover: #312E81;
  --color-success:  #059669;
  --color-warning:  #D97706;
  --color-error:    #DC2626;
  --color-overlay:  rgba(15, 23, 42, 0.5);

  --radius-sm:  6px;
  --radius-md:  12px;
  --radius-lg:  20px;

  --shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.08);
  --shadow-md: 0 4px 16px rgba(0, 0, 0, 0.10);
  --shadow-lg: 0 8px 32px rgba(0, 0, 0, 0.12);

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;
}
```

- [ ] **Step 2: Create _reset.scss**

```scss
// src/styles/_reset.scss
*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html {
  -webkit-text-size-adjust: 100%;
  touch-action: manipulation;
}

body {
  background-color: var(--color-bg);
  color: var(--color-text);
  min-height: 100dvh;
  -webkit-font-smoothing: antialiased;
}

button {
  cursor: pointer;
  border: none;
  background: none;
  font: inherit;
}

img, svg {
  display: block;
  max-width: 100%;
}

a {
  color: inherit;
  text-decoration: none;
}
```

- [ ] **Step 3: Create _typography.scss**

```scss
// src/styles/_typography.scss
@import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&display=swap');

:root {
  --font-sans: 'Manrope', system-ui, sans-serif;
}

body {
  font-family: var(--font-sans);
  font-size: 16px;
  line-height: 1.5;
  font-weight: 400;
}

h1 { font-size: clamp(1.5rem, 4vw, 2rem);   font-weight: 700; line-height: 1.2; }
h2 { font-size: clamp(1.25rem, 3vw, 1.5rem); font-weight: 600; line-height: 1.3; }
h3 { font-size: 1.125rem; font-weight: 600; }
```

- [ ] **Step 4: Update app/globals.css**

Rename `app/globals.css` to `app/globals.scss` and replace content:

```bash
mv app/globals.css app/globals.scss
```

```scss
// app/globals.scss
@use '../src/styles/variables';
@use '../src/styles/reset';
@use '../src/styles/typography';
```

- [ ] **Step 5: Update layout.tsx import**

```typescript
// app/layout.tsx
import type { Metadata } from "next"
import "./globals.scss"
import LayoutClient from "./layout.c"

export const metadata: Metadata = {
  title: "Мектеп / Мектеп",
  description: "Учёт прихода учителей",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ru">
      <body>
        <LayoutClient>{children}</LayoutClient>
      </body>
    </html>
  )
}
```

- [ ] **Step 6: Commit**

```bash
git add src/styles/ app/globals.scss app/layout.tsx
git commit -m "feat: add SCSS design system with tokens and typography"
```

---

## Task 7: Motion tokens

**Files:**
- Create: `src/lib/motion-tokens.ts`
- Create: `src/lib/motion-config.ts`
- Create: `src/hooks/use-reduced-motion.ts`

- [ ] **Step 1: Create motion-tokens.ts**

```typescript
// src/lib/motion-tokens.ts
export const motionTokens = {
  duration: {
    instant: 0.08,
    fast:    0.18,
    normal:  0.35,
    slow:    0.6,
  },
  easing: {
    smooth: [0.22, 1, 0.36, 1] as [number, number, number, number],
    sharp:  [0.4, 0, 0.2, 1]  as [number, number, number, number],
  },
  distance: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
  },
  scale: {
    subtle: 0.98,
    press:  0.97,
    pop:    1.02,
  },
}

export const springs = {
  snappy:  { type: "spring" as const, stiffness: 300, damping: 30 },
  gentle:  { type: "spring" as const, stiffness: 120, damping: 14 },
  instant: { type: "spring" as const, stiffness: 600, damping: 35 },
}
```

- [ ] **Step 2: Create motion-config.ts**

```typescript
// src/lib/motion-config.ts
export const motionConfig = {
  isLowEnd(): boolean {
    if (typeof navigator === "undefined") return false
    if (navigator.deviceMemory !== undefined) return navigator.deviceMemory <= 2
    return navigator.hardwareConcurrency <= 4
  },

  prefersReduced(): boolean {
    if (typeof window === "undefined") return false
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches
  },

  shouldAnimate({ essential = false } = {}): boolean {
    if (this.prefersReduced()) return false
    if (!essential && this.isLowEnd()) return false
    return true
  },
}
```

- [ ] **Step 3: Create use-reduced-motion hook**

```typescript
// src/hooks/use-reduced-motion.ts
"use client"
import { useReducedMotion } from "motion/react"
import { motionTokens } from "@/src/lib/motion-tokens"

export function useSafeMotion(fullY = motionTokens.distance.md) {
  const reduce = useReducedMotion()
  return {
    initial: { opacity: 0, y: reduce ? 0 : fullY },
    animate: { opacity: 1, y: 0 },
    exit:    { opacity: 0, y: reduce ? 0 : -fullY },
    transition: {
      duration: reduce ? motionTokens.duration.instant : motionTokens.duration.normal,
      ease: motionTokens.easing.smooth,
    },
  }
}
```

- [ ] **Step 4: Commit**

```bash
git add src/lib/motion-tokens.ts src/lib/motion-config.ts src/hooks/use-reduced-motion.ts
git commit -m "feat: add motion token system with low-end device gate"
```

---

## Task 8: next-intl setup

**Files:**
- Create: `src/i18n/ru.json`
- Create: `src/i18n/ky.json`
- Create: `i18n/request.ts`
- Modify: `next.config.ts`
- Modify: `app/layout.c.tsx`

- [ ] **Step 1: Create Russian translations**

```json
// src/i18n/ru.json
{
  "common": {
    "appName": "Мектеп",
    "ru": "Рус",
    "ky": "Кыр",
    "loading": "Загрузка...",
    "error": "Ошибка",
    "save": "Сохранить",
    "cancel": "Отмена",
    "close": "Закрыть"
  },
  "modals": {
    "registration": {
      "title": "Регистрация",
      "phone": "Номер телефона",
      "firstName": "Имя",
      "lastName": "Фамилия",
      "submit": "Зарегистрироваться",
      "phonePlaceholder": "+996 700 000000"
    },
    "checkIn": {
      "title": "Я пришёл",
      "subtitle": "Отметьте ваш приход в школу",
      "button": "Отметить приход",
      "success": "Приход отмечен"
    },
    "checkOut": {
      "title": "Я ухожу",
      "subtitle": "Отметьте ваш уход из школы",
      "button": "Отметить уход",
      "success": "Уход отмечен"
    }
  },
  "dashboard": {
    "daysPresent": "Дней присутствия",
    "totalHours": "Всего часов",
    "avgArrival": "Средний приход",
    "shortDays": "Коротких дней",
    "streak": "Серия",
    "calendar": "Календарь явки",
    "weekChart": "Часы за неделю",
    "dayDone": "День завершён",
    "workedHours": "Отработано {{hours}}ч {{minutes}}м"
  },
  "admin": {
    "title": "Директор / Завуч",
    "week": "Неделя",
    "prevWeek": "← Пред.",
    "nextWeek": "След. →",
    "teacher": "Учитель",
    "total": "Итого",
    "copyData": "Скопировать данные",
    "copied": "Скопировано!",
    "days": {
      "mon": "Пн",
      "tue": "Вт",
      "wed": "Ср",
      "thu": "Чт",
      "fri": "Пт",
      "sat": "Сб",
      "sun": "Вс"
    }
  }
}
```

- [ ] **Step 2: Create Kyrgyz translations**

```json
// src/i18n/ky.json
{
  "common": {
    "appName": "Мектеп",
    "ru": "Рус",
    "ky": "Кыр",
    "loading": "Жүктөлүүдө...",
    "error": "Ката",
    "save": "Сактоо",
    "cancel": "Жокко чыгаруу",
    "close": "Жабуу"
  },
  "modals": {
    "registration": {
      "title": "Каттоо",
      "phone": "Телефон номери",
      "firstName": "Аты",
      "lastName": "Фамилиясы",
      "submit": "Катталуу",
      "phonePlaceholder": "+996 700 000000"
    },
    "checkIn": {
      "title": "Мен келдим",
      "subtitle": "Мектепке келгениңизди белгилеңиз",
      "button": "Келгенди белгилөө",
      "success": "Келгени белгиленди"
    },
    "checkOut": {
      "title": "Мен кетем",
      "subtitle": "Мектептен кеткениңизди белгилеңиз",
      "button": "Кеткенди белгилөө",
      "success": "Кеткени белгиленди"
    }
  },
  "dashboard": {
    "daysPresent": "Катышкан күндөр",
    "totalHours": "Бардык саат",
    "avgArrival": "Орточо келүү",
    "shortDays": "Кыска күндөр",
    "streak": "Сериясы",
    "calendar": "Катышуу календары",
    "weekChart": "Жумадагы саат",
    "dayDone": "Күн аяктады",
    "workedHours": "{{hours}}с {{minutes}}м иштелди"
  },
  "admin": {
    "title": "Директор / Завуч",
    "week": "Жума",
    "prevWeek": "← Мурунку",
    "nextWeek": "Кийинки →",
    "teacher": "Мугалим",
    "total": "Жыйынтык",
    "copyData": "Маалыматты көчүрүү",
    "copied": "Көчүрүлдү!",
    "days": {
      "mon": "Дш",
      "tue": "Шш",
      "wed": "Шр",
      "thu": "Бш",
      "fri": "Жм",
      "sat": "Иш",
      "sun": "Жк"
    }
  }
}
```

- [ ] **Step 3: Create i18n/request.ts**

```typescript
// i18n/request.ts
import { getRequestConfig } from "next-intl/server"
import { cookies } from "next/headers"

export default getRequestConfig(async () => {
  const cookieStore = await cookies()
  const locale = cookieStore.get("NEXT_LOCALE")?.value ?? "ru"
  const validLocale = ["ru", "ky"].includes(locale) ? locale : "ru"

  return {
    locale: validLocale,
    messages: (await import(`./src/i18n/${validLocale}.json`)).default,
  }
})
```

- [ ] **Step 4: Update next.config.ts**

```typescript
// next.config.ts
import type { NextConfig } from "next"
import createNextIntlPlugin from "next-intl/plugin"

const withNextIntl = createNextIntlPlugin()

const nextConfig: NextConfig = {}

export default withNextIntl(nextConfig)
```

- [ ] **Step 5: Update app/layout.c.tsx**

```typescript
// app/layout.c.tsx
"use client"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import { NextIntlClientProvider } from "next-intl"
import { Toaster } from "react-hot-toast"
import { FC, ReactNode, useState } from "react"

interface ILay {
  children: ReactNode
  messages: Record<string, unknown>
  locale: string
}

const LayoutClient: FC<ILay> = ({ children, messages, locale }) => {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: 1 },
    },
  }))

  return (
    <NextIntlClientProvider messages={messages} locale={locale}>
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              fontFamily: "var(--font-sans)",
              fontSize: "14px",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--color-border)",
            },
          }}
        />
        <ReactQueryDevtools initialIsOpen={false} />
      </QueryClientProvider>
    </NextIntlClientProvider>
  )
}

export default LayoutClient
```

- [ ] **Step 6: Update app/layout.tsx to pass messages**

```typescript
// app/layout.tsx
import type { Metadata } from "next"
import "./globals.scss"
import LayoutClient from "./layout.c"
import { getLocale, getMessages } from "next-intl/server"

export const metadata: Metadata = {
  title: "Мектеп",
  description: "Учёт прихода учителей",
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale()
  const messages = await getMessages()

  return (
    <html lang={locale}>
      <body>
        <LayoutClient messages={messages} locale={locale}>
          {children}
        </LayoutClient>
      </body>
    </html>
  )
}
```

- [ ] **Step 7: Verify dev server starts**

```bash
bun run dev
```

Expected: no errors on `http://localhost:3000`

- [ ] **Step 8: Remove now-unused Provider.tsx**

`layout.c.tsx` now owns QueryClient directly — `Provider.tsx` is dead code.

```bash
rm src/provider/Provider.tsx
```

- [ ] **Step 9: Commit**

```bash
git add src/i18n/ i18n/ next.config.ts app/layout.tsx app/layout.c.tsx
git rm src/provider/Provider.tsx
git commit -m "feat: add next-intl with Russian and Kyrgyz translations"
```

---

## Task 9: Zustand UI store

**Files:**
- Create: `src/stores/ui-store.ts`

- [ ] **Step 1: Create UI store**

```typescript
// src/stores/ui-store.ts
import { create } from "zustand"

export type ModalType = "registration" | "check-in" | "check-out" | null

interface UIStore {
  modal: ModalType
  locale: string
  openModal: (modal: ModalType) => void
  closeModal: () => void
  setLocale: (locale: string) => void
}

export const useUIStore = create<UIStore>((set) => ({
  modal: null,
  locale: "ru",
  openModal: (modal) => set({ modal }),
  closeModal: () => set({ modal: null }),
  setLocale: (locale) => set({ locale }),
}))
```

- [ ] **Step 2: Commit**

```bash
git add src/stores/ui-store.ts
git commit -m "feat: add zustand ui store for modal and locale state"
```

---

## Task 10: API route — /api/register

**Files:**
- Create: `app/api/register/route.ts`

- [ ] **Step 1: Create register route**

```typescript
// app/api/register/route.ts
import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"

const schema = z.object({
  phone: z.string().min(10).max(20),
  firstName: z.string().min(1).max(50).trim(),
  lastName: z.string().min(1).max(50).trim(),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const data = schema.parse(body)

    const existing = await prisma.user.findUnique({ where: { phone: data.phone } })
    if (existing) {
      return NextResponse.json({ error: "Phone already registered" }, { status: 409 })
    }

    const user = await prisma.user.create({ data })
    const session = await getSession()
    session.userId = user.id
    session.role = user.role
    await session.save()

    return NextResponse.json({
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    }, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors }, { status: 400 })
    }
    console.error("[POST /api/register]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
```

- [ ] **Step 2: Manual test**

With dev server running, test via curl:

```bash
curl -X POST http://localhost:3000/api/register \
  -H "Content-Type: application/json" \
  -d '{"phone":"+996700000001","firstName":"Айгүл","lastName":"Бекова"}'
```

Expected: `{"id":"...","firstName":"Айгүл","lastName":"Бекова","role":"teacher"}` with status 201

- [ ] **Step 3: Commit**

```bash
git add app/api/register/route.ts
git commit -m "feat: add register API route with zod validation and session"
```

---

## Task 11: API route — /api/login

**Files:**
- Create: `app/api/login/route.ts`

- [ ] **Step 1: Create login route**

```typescript
// app/api/login/route.ts
import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"

const schema = z.object({
  phone: z.string().min(10).max(20),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const data = schema.parse(body)

    const user = await prisma.user.findUnique({ where: { phone: data.phone } })
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const session = await getSession()
    session.userId = user.id
    session.role = user.role
    await session.save()

    return NextResponse.json({
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors }, { status: 400 })
    }
    console.error("[POST /api/login]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/login/route.ts
git commit -m "feat: add login API route"
```

---

## Task 12: API route — /api/attendance/today

**Files:**
- Create: `app/api/attendance/today/route.ts`
- Create: `src/lib/date-helpers.ts`

- [ ] **Step 1: Create date helpers**

```typescript
// src/lib/date-helpers.ts
import { toZonedTime } from "date-fns-tz"
import { startOfDay, endOfDay } from "date-fns"

export const SCHOOL_TZ = "Asia/Bishkek"

export function getTodayRange() {
  const now = new Date()
  const zonedNow = toZonedTime(now, SCHOOL_TZ)
  const dayStart = startOfDay(zonedNow)
  const dayEnd = endOfDay(zonedNow)

  return {
    date: dayStart,
    gte: dayStart,
    lte: dayEnd,
  }
}
```

- [ ] **Step 2: Create today route**

```typescript
// app/api/attendance/today/route.ts
import { NextResponse } from "next/server"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"
import { getTodayRange } from "@/src/lib/date-helpers"

export async function GET() {
  try {
    const session = await getSession()
    if (!session.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { date } = getTodayRange()

    const record = await prisma.attendance.findUnique({
      where: {
        userId_date: {
          userId: session.userId,
          date,
        },
      },
    })

    return NextResponse.json({ record })
  } catch (error) {
    console.error("[GET /api/attendance/today]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add app/api/attendance/today/ src/lib/date-helpers.ts
git commit -m "feat: add attendance/today API route with timezone handling"
```

---

## Task 13: API route — /api/attendance/check-in

**Files:**
- Create: `app/api/attendance/check-in/route.ts`

- [ ] **Step 1: Create check-in route**

```typescript
// app/api/attendance/check-in/route.ts
import { NextResponse } from "next/server"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"
import { getTodayRange } from "@/src/lib/date-helpers"

export async function POST() {
  try {
    const session = await getSession()
    if (!session.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { date } = getTodayRange()
    const now = new Date()

    const existing = await prisma.attendance.findUnique({
      where: { userId_date: { userId: session.userId, date } },
    })

    if (existing) {
      return NextResponse.json({ error: "Already checked in today" }, { status: 409 })
    }

    const record = await prisma.attendance.create({
      data: {
        userId: session.userId,
        date,
        checkInAt: now,
        status: "open",
      },
    })

    return NextResponse.json({ record }, { status: 201 })
  } catch (error) {
    console.error("[POST /api/attendance/check-in]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/attendance/check-in/route.ts
git commit -m "feat: add check-in API route"
```

---

## Task 14: API route — /api/attendance/check-out

**Files:**
- Create: `app/api/attendance/check-out/route.ts`

- [ ] **Step 1: Create check-out route**

```typescript
// app/api/attendance/check-out/route.ts
import { NextResponse } from "next/server"
import { differenceInMinutes } from "date-fns"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"
import { getTodayRange } from "@/src/lib/date-helpers"

const MIN_WORK_MINUTES = 360 // 6 hours

export async function POST() {
  try {
    const session = await getSession()
    if (!session.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { date } = getTodayRange()
    const now = new Date()

    const existing = await prisma.attendance.findUnique({
      where: { userId_date: { userId: session.userId, date } },
    })

    if (!existing || !existing.checkInAt) {
      return NextResponse.json({ error: "No check-in found for today" }, { status: 404 })
    }

    if (existing.checkOutAt) {
      return NextResponse.json({ error: "Already checked out today" }, { status: 409 })
    }

    const workedMinutes = differenceInMinutes(now, existing.checkInAt)
    const status = workedMinutes < MIN_WORK_MINUTES ? "short" : "ok"

    const record = await prisma.attendance.update({
      where: { userId_date: { userId: session.userId, date } },
      data: { checkOutAt: now, workedMinutes, status },
    })

    return NextResponse.json({ record })
  } catch (error) {
    console.error("[POST /api/attendance/check-out]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/attendance/check-out/route.ts
git commit -m "feat: add check-out route with worked minutes calculation"
```

---

## Task 15: API route — /api/stats

**Files:**
- Create: `app/api/stats/route.ts`

- [ ] **Step 1: Create stats route**

```typescript
// app/api/stats/route.ts
import { NextResponse } from "next/server"
import { subDays, startOfWeek, format } from "date-fns"
import { toZonedTime } from "date-fns-tz"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"
import { SCHOOL_TZ } from "@/src/lib/date-helpers"

export async function GET() {
  try {
    const session = await getSession()
    if (!session.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const now = toZonedTime(new Date(), SCHOOL_TZ)
    const thirtyDaysAgo = subDays(now, 30)
    const weekStart = startOfWeek(now, { weekStartsOn: 1 })

    const records = await prisma.attendance.findMany({
      where: {
        userId: session.userId,
        date: { gte: thirtyDaysAgo },
      },
      orderBy: { date: "asc" },
    })

    // Calendar: last 30 days
    const calendar = records.map((r) => ({
      date: format(r.date, "yyyy-MM-dd"),
      status: r.status,
      workedMinutes: r.workedMinutes,
    }))

    // Weekly chart: current week Mon–Sun
    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const day = new Date(weekStart)
      day.setDate(weekStart.getDate() + i)
      return format(day, "yyyy-MM-dd")
    })

    const weekChart = weekDays.map((day) => {
      const rec = records.find((r) => format(r.date, "yyyy-MM-dd") === day)
      return {
        day,
        minutes: rec?.workedMinutes ?? 0,
      }
    })

    // Summary stats
    const presentDays = records.filter((r) => r.checkInAt).length
    const totalMinutes = records.reduce((sum, r) => sum + (r.workedMinutes ?? 0), 0)
    const shortDays = records.filter((r) => r.status === "short").length

    const checkInTimes = records
      .filter((r) => r.checkInAt)
      .map((r) => {
        const d = toZonedTime(r.checkInAt!, SCHOOL_TZ)
        return d.getHours() * 60 + d.getMinutes()
      })
    const avgArrivalMinutes =
      checkInTimes.length > 0
        ? Math.round(checkInTimes.reduce((a, b) => a + b, 0) / checkInTimes.length)
        : null

    const streak = calculateStreak(records)

    return NextResponse.json({
      calendar,
      weekChart,
      stats: {
        presentDays,
        totalMinutes,
        shortDays,
        avgArrivalMinutes,
        streak,
      },
    })
  } catch (error) {
    console.error("[GET /api/stats]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

function calculateStreak(
  records: { date: Date; checkInAt: Date | null }[]
): number {
  const sorted = [...records]
    .filter((r) => r.checkInAt)
    .sort((a, b) => b.date.getTime() - a.date.getTime())

  if (sorted.length === 0) return 0

  let streak = 1
  for (let i = 1; i < sorted.length; i++) {
    const diff =
      (sorted[i - 1].date.getTime() - sorted[i].date.getTime()) /
      (1000 * 60 * 60 * 24)
    if (diff === 1) {
      streak++
    } else {
      break
    }
  }
  return streak
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/stats/route.ts
git commit -m "feat: add stats API route with calendar, weekly chart, and summary"
```

---

## Task 16: API route — /api/admin/week

**Files:**
- Create: `app/api/admin/week/route.ts`

- [ ] **Step 1: Create admin week route**

```typescript
// app/api/admin/week/route.ts
import { NextResponse } from "next/server"
import { startOfWeek, addDays, format } from "date-fns"
import { toZonedTime } from "date-fns-tz"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"
import { SCHOOL_TZ } from "@/src/lib/date-helpers"

export async function GET(request: Request) {
  try {
    const session = await getSession()
    if (!session.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    if (session.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const offsetStr = searchParams.get("offset") ?? "0"
    const offset = parseInt(offsetStr, 10)

    const now = toZonedTime(new Date(), SCHOOL_TZ)
    const weekStart = startOfWeek(now, { weekStartsOn: 1 })
    weekStart.setDate(weekStart.getDate() + offset * 7)

    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))

    const teachers = await prisma.user.findMany({
      where: { role: "teacher" },
      include: {
        attendance: {
          where: {
            date: {
              gte: weekDays[0],
              lte: weekDays[6],
            },
          },
        },
      },
      orderBy: { lastName: "asc" },
    })

    const rows = teachers.map((teacher) => {
      const days: Record<string, number | null> = {}
      let totalMinutes = 0

      weekDays.forEach((day) => {
        const key = format(day, "yyyy-MM-dd")
        const rec = teacher.attendance.find(
          (a) => format(a.date, "yyyy-MM-dd") === key
        )
        days[key] = rec?.workedMinutes ?? null
        totalMinutes += rec?.workedMinutes ?? 0
      })

      return {
        id: teacher.id,
        name: `${teacher.lastName} ${teacher.firstName}`,
        days,
        totalMinutes,
      }
    })

    return NextResponse.json({
      weekStart: format(weekDays[0], "yyyy-MM-dd"),
      weekEnd: format(weekDays[6], "yyyy-MM-dd"),
      days: weekDays.map((d) => format(d, "yyyy-MM-dd")),
      rows,
    })
  } catch (error) {
    console.error("[GET /api/admin/week]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/admin/week/route.ts
git commit -m "feat: add admin week API route with teachers x days matrix"
```

---

## Task 17: API route — /api/cron/auto-close

**Files:**
- Create: `app/api/cron/auto-close/route.ts`

- [ ] **Step 1: Create cron route**

```typescript
// app/api/cron/auto-close/route.ts
import { NextResponse } from "next/server"
import { prisma } from "@/src/lib/prisma"
import { getTodayRange } from "@/src/lib/date-helpers"

export async function POST(request: Request) {
  const authHeader = request.headers.get("Authorization")
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { date } = getTodayRange()

    const result = await prisma.attendance.updateMany({
      where: {
        date,
        status: "open",
        checkInAt: { not: null },
        checkOutAt: null,
      },
      data: {
        status: "no_checkout",
      },
    })

    return NextResponse.json({ closed: result.count })
  } catch (error) {
    console.error("[POST /api/cron/auto-close]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/cron/auto-close/route.ts
git commit -m "feat: add cron auto-close route for missed check-outs"
```

---

## Task 18: openapi.json + Orval config

**Files:**
- Create: `openapi.json`
- Modify: `orval.config.ts`
- Create: `src/api/index.ts`

- [ ] **Step 1: Create openapi.json**

```json
// openapi.json
{
  "openapi": "3.0.0",
  "info": { "title": "School Attendance API", "version": "1.0.0" },
  "paths": {
    "/api/register": {
      "post": {
        "tags": ["auth"],
        "operationId": "register",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": { "$ref": "#/components/schemas/RegisterRequest" }
            }
          }
        },
        "responses": {
          "201": {
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/UserResponse" }
              }
            }
          }
        }
      }
    },
    "/api/login": {
      "post": {
        "tags": ["auth"],
        "operationId": "login",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": { "$ref": "#/components/schemas/LoginRequest" }
            }
          }
        },
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/UserResponse" }
              }
            }
          }
        }
      }
    },
    "/api/attendance/today": {
      "get": {
        "tags": ["attendance"],
        "operationId": "getAttendanceToday",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/TodayResponse" }
              }
            }
          }
        }
      }
    },
    "/api/attendance/check-in": {
      "post": {
        "tags": ["attendance"],
        "operationId": "checkIn",
        "responses": {
          "201": {
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/AttendanceRecordResponse" }
              }
            }
          }
        }
      }
    },
    "/api/attendance/check-out": {
      "post": {
        "tags": ["attendance"],
        "operationId": "checkOut",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/AttendanceRecordResponse" }
              }
            }
          }
        }
      }
    },
    "/api/stats": {
      "get": {
        "tags": ["stats"],
        "operationId": "getStats",
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/StatsResponse" }
              }
            }
          }
        }
      }
    },
    "/api/admin/week": {
      "get": {
        "tags": ["admin"],
        "operationId": "getAdminWeek",
        "parameters": [
          {
            "name": "offset",
            "in": "query",
            "schema": { "type": "integer", "default": 0 }
          }
        ],
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/AdminWeekResponse" }
              }
            }
          }
        }
      }
    }
  },
  "components": {
    "schemas": {
      "RegisterRequest": {
        "type": "object",
        "required": ["phone", "firstName", "lastName"],
        "properties": {
          "phone": { "type": "string" },
          "firstName": { "type": "string" },
          "lastName": { "type": "string" }
        }
      },
      "LoginRequest": {
        "type": "object",
        "required": ["phone"],
        "properties": {
          "phone": { "type": "string" }
        }
      },
      "UserResponse": {
        "type": "object",
        "properties": {
          "id": { "type": "string" },
          "firstName": { "type": "string" },
          "lastName": { "type": "string" },
          "role": { "type": "string" }
        }
      },
      "AttendanceRecord": {
        "type": "object",
        "properties": {
          "id": { "type": "string" },
          "userId": { "type": "string" },
          "date": { "type": "string" },
          "checkInAt": { "type": "string", "nullable": true },
          "checkOutAt": { "type": "string", "nullable": true },
          "workedMinutes": { "type": "integer", "nullable": true },
          "status": { "type": "string" }
        }
      },
      "TodayResponse": {
        "type": "object",
        "properties": {
          "record": {
            "nullable": true,
            "allOf": [{ "$ref": "#/components/schemas/AttendanceRecord" }]
          }
        }
      },
      "AttendanceRecordResponse": {
        "type": "object",
        "properties": {
          "record": { "$ref": "#/components/schemas/AttendanceRecord" }
        }
      },
      "CalendarDay": {
        "type": "object",
        "properties": {
          "date": { "type": "string" },
          "status": { "type": "string" },
          "workedMinutes": { "type": "integer", "nullable": true }
        }
      },
      "WeekDay": {
        "type": "object",
        "properties": {
          "day": { "type": "string" },
          "minutes": { "type": "integer" }
        }
      },
      "StatsResponse": {
        "type": "object",
        "properties": {
          "calendar": { "type": "array", "items": { "$ref": "#/components/schemas/CalendarDay" } },
          "weekChart": { "type": "array", "items": { "$ref": "#/components/schemas/WeekDay" } },
          "stats": {
            "type": "object",
            "properties": {
              "presentDays": { "type": "integer" },
              "totalMinutes": { "type": "integer" },
              "shortDays": { "type": "integer" },
              "avgArrivalMinutes": { "type": "integer", "nullable": true },
              "streak": { "type": "integer" }
            }
          }
        }
      },
      "AdminWeekRow": {
        "type": "object",
        "properties": {
          "id": { "type": "string" },
          "name": { "type": "string" },
          "days": { "type": "object", "additionalProperties": { "type": "integer", "nullable": true } },
          "totalMinutes": { "type": "integer" }
        }
      },
      "AdminWeekResponse": {
        "type": "object",
        "properties": {
          "weekStart": { "type": "string" },
          "weekEnd": { "type": "string" },
          "days": { "type": "array", "items": { "type": "string" } },
          "rows": { "type": "array", "items": { "$ref": "#/components/schemas/AdminWeekRow" } }
        }
      }
    }
  }
}
```

- [ ] **Step 2: Update orval.config.ts**

```typescript
// orval.config.ts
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
}
```

- [ ] **Step 3: Create src/api/index.ts**

```typescript
// src/api/index.ts
import axios, { type AxiosRequestConfig } from "axios"

export const customInstance = async <T>(
  config: AxiosRequestConfig
): Promise<T> => {
  const { data } = await axios({ ...config })
  return data
}
```

- [ ] **Step 4: Generate API hooks**

```bash
bun run generate-api
```

Expected: files created in `src/api/generated/`

- [ ] **Step 5: Add generated files to gitignore or commit them**

If you want to commit generated files (recommended for CI stability):

```bash
git add openapi.json orval.config.ts src/api/index.ts src/api/generated/
git commit -m "feat: add openapi spec, update orval config, and generate API hooks"
```

---

## Task 19: ModalOverlay + Skeleton UI components

**Files:**
- Create: `src/components/ui/modal-overlay/ModalOverlay.tsx`
- Create: `src/components/ui/modal-overlay/ModalOverlay.module.scss`
- Create: `src/components/ui/skeleton/Skeleton.tsx`
- Create: `src/components/ui/skeleton/Skeleton.module.scss`

- [ ] **Step 1: Create ModalOverlay component**

```typescript
// src/components/ui/modal-overlay/ModalOverlay.tsx
"use client"
import { useEffect, useRef } from "react"
import { motion } from "motion/react"
import { motionTokens } from "@/src/lib/motion-tokens"
import scss from "./ModalOverlay.module.scss"

interface ModalOverlayProps {
  onClose: () => void
  children: React.ReactNode
}

export function ModalOverlay({ onClose, children }: ModalOverlayProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => { document.body.style.overflow = prev }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  return (
    <motion.div
      className={scss.overlay}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: motionTokens.duration.fast, ease: motionTokens.easing.smooth }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <motion.div
        ref={ref}
        className={scss.panel}
        role="dialog"
        aria-modal="true"
        initial={{ opacity: 0, scale: 0.95, y: motionTokens.distance.md }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: motionTokens.distance.sm }}
        transition={{ duration: motionTokens.duration.normal, ease: motionTokens.easing.smooth }}
      >
        {children}
      </motion.div>
    </motion.div>
  )
}
```

- [ ] **Step 2: Create ModalOverlay styles**

```scss
// src/components/ui/modal-overlay/ModalOverlay.module.scss
.overlay {
  position: fixed;
  inset: 0;
  background: var(--color-overlay);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 100;
  padding: var(--space-4);

  @media (min-width: 480px) {
    align-items: center;
  }
}

.panel {
  background: var(--color-bg);
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  padding: var(--space-8) var(--space-6);
  width: 100%;
  max-width: 420px;
  box-shadow: var(--shadow-lg);

  @media (min-width: 480px) {
    border-radius: var(--radius-lg);
  }
}
```

- [ ] **Step 3: Create Skeleton component**

```typescript
// src/components/ui/skeleton/Skeleton.tsx
"use client"
import { motion } from "motion/react"
import { motionConfig } from "@/src/lib/motion-config"
import scss from "./Skeleton.module.scss"

interface SkeletonProps {
  width?: string
  height?: string
  className?: string
}

export function Skeleton({ width = "100%", height = "20px", className }: SkeletonProps) {
  const animate = motionConfig.shouldAnimate()

  if (!animate) {
    return <div className={`${scss.skeleton} ${className ?? ""}`} style={{ width, height }} />
  }

  return (
    <motion.div
      className={`${scss.skeleton} ${className ?? ""}`}
      style={{ width, height }}
      animate={{ opacity: [0.5, 1, 0.5] }}
      transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
    />
  )
}
```

- [ ] **Step 4: Create Skeleton styles**

```scss
// src/components/ui/skeleton/Skeleton.module.scss
.skeleton {
  background: var(--color-border);
  border-radius: var(--radius-sm);
  display: block;
}
```

- [ ] **Step 5: Commit**

```bash
git add src/components/ui/
git commit -m "feat: add ModalOverlay and Skeleton UI components"
```

---

## Task 20: Registration modal

**Files:**
- Create: `src/components/modals/registration-modal/RegistrationModal.tsx`
- Create: `src/components/modals/registration-modal/RegistrationModal.module.scss`

- [ ] **Step 1: Create RegistrationModal**

```typescript
// src/components/modals/registration-modal/RegistrationModal.tsx
"use client"
import { useForm } from "react-hook-form"
import { motion } from "motion/react"
import { useTranslations } from "next-intl"
import toast from "react-hot-toast"
import { useRegister } from "@/src/api/generated/endpoints/auth/auth"
import { useUIStore } from "@/src/stores/ui-store"
import { ModalOverlay } from "@/src/components/ui/modal-overlay/ModalOverlay"
import { motionTokens, springs } from "@/src/lib/motion-tokens"
import scss from "./RegistrationModal.module.scss"

interface FormValues {
  phone: string
  firstName: string
  lastName: string
}

export function RegistrationModal() {
  const t = useTranslations("modals.registration")
  const closeModal = useUIStore((s) => s.closeModal)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>()
  const { mutateAsync } = useRegister()

  const onSubmit = async (values: FormValues) => {
    try {
      await mutateAsync({ data: values })
      closeModal()
    } catch {
      toast.error("Ошибка регистрации. Проверьте данные.")
    }
  }

  return (
    <ModalOverlay onClose={closeModal}>
      <h2 className={scss.title}>{t("title")}</h2>
      <form onSubmit={handleSubmit(onSubmit)} className={scss.form}>
        <div className={scss.field}>
          <label className={scss.label}>{t("phone")}</label>
          <input
            className={scss.input}
            type="tel"
            placeholder={t("phonePlaceholder")}
            {...register("phone", { required: true, minLength: 10 })}
          />
          {errors.phone && <span className={scss.error}>Введите номер телефона</span>}
        </div>
        <div className={scss.field}>
          <label className={scss.label}>{t("firstName")}</label>
          <input
            className={scss.input}
            type="text"
            {...register("firstName", { required: true })}
          />
          {errors.firstName && <span className={scss.error}>Введите имя</span>}
        </div>
        <div className={scss.field}>
          <label className={scss.label}>{t("lastName")}</label>
          <input
            className={scss.input}
            type="text"
            {...register("lastName", { required: true })}
          />
          {errors.lastName && <span className={scss.error}>Введите фамилию</span>}
        </div>
        <motion.button
          type="submit"
          className={scss.button}
          disabled={isSubmitting}
          whileTap={{ scale: motionTokens.scale.press }}
          transition={springs.snappy}
        >
          {isSubmitting ? "..." : t("submit")}
        </motion.button>
      </form>
    </ModalOverlay>
  )
}
```

- [ ] **Step 2: Create RegistrationModal styles**

```scss
// src/components/modals/registration-modal/RegistrationModal.module.scss
.title {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-text);
  margin-bottom: var(--space-6);
}

.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-muted);
}

.input {
  padding: var(--space-3) var(--space-4);
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: 1rem;
  font-family: var(--font-sans);
  color: var(--color-text);
  background: var(--color-surface);
  transition: border-color 0.15s ease;
  -webkit-appearance: none;

  &:focus {
    outline: none;
    border-color: var(--color-accent);
  }
}

.error {
  font-size: 0.75rem;
  color: var(--color-error);
}

.button {
  margin-top: var(--space-2);
  padding: var(--space-4);
  background: var(--color-accent);
  color: #fff;
  border-radius: var(--radius-md);
  font-size: 1rem;
  font-weight: 600;
  font-family: var(--font-sans);
  transition: background 0.15s ease;

  &:hover:not(:disabled) {
    background: var(--color-accent-hover);
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/modals/registration-modal/
git commit -m "feat: add registration modal with react-hook-form and orval mutation"
```

---

## Task 21: Check-in modal

**Files:**
- Create: `src/components/modals/check-in-modal/CheckInModal.tsx`
- Create: `src/components/modals/check-in-modal/CheckInModal.module.scss`

- [ ] **Step 1: Create CheckInModal**

```typescript
// src/components/modals/check-in-modal/CheckInModal.tsx
"use client"
import { motion } from "motion/react"
import { useTranslations } from "next-intl"
import toast from "react-hot-toast"
import { useQueryClient } from "@tanstack/react-query"
import { useCheckIn, getGetAttendanceTodayQueryKey } from "@/src/api/generated/endpoints/attendance/attendance"
import { useUIStore } from "@/src/stores/ui-store"
import { ModalOverlay } from "@/src/components/ui/modal-overlay/ModalOverlay"
import { motionTokens, springs } from "@/src/lib/motion-tokens"
import scss from "./CheckInModal.module.scss"

export function CheckInModal() {
  const t = useTranslations("modals.checkIn")
  const closeModal = useUIStore((s) => s.closeModal)
  const queryClient = useQueryClient()
  const { mutateAsync, isPending } = useCheckIn()

  const handleCheckIn = async () => {
    try {
      await mutateAsync()
      await queryClient.invalidateQueries({ queryKey: getGetAttendanceTodayQueryKey() })
      toast.success(t("success"))
      closeModal()
    } catch {
      toast.error("Ошибка. Попробуйте ещё раз.")
    }
  }

  return (
    <ModalOverlay onClose={closeModal}>
      <div className={scss.content}>
        <div className={scss.icon}>✓</div>
        <h2 className={scss.title}>{t("title")}</h2>
        <p className={scss.subtitle}>{t("subtitle")}</p>
        <motion.button
          className={scss.button}
          disabled={isPending}
          onClick={handleCheckIn}
          whileTap={{ scale: motionTokens.scale.press }}
          transition={springs.snappy}
        >
          {isPending ? "..." : t("button")}
        </motion.button>
      </div>
    </ModalOverlay>
  )
}
```

- [ ] **Step 2: Create CheckInModal styles**

```scss
// src/components/modals/check-in-modal/CheckInModal.module.scss
.content {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: var(--space-4);
  padding: var(--space-4) 0;
}

.icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--color-success);
  color: #fff;
  font-size: 1.75rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.title {
  font-size: 1.375rem;
  font-weight: 700;
  color: var(--color-text);
}

.subtitle {
  font-size: 0.9375rem;
  color: var(--color-muted);
  max-width: 260px;
}

.button {
  margin-top: var(--space-2);
  padding: var(--space-4) var(--space-8);
  background: var(--color-success);
  color: #fff;
  border-radius: var(--radius-md);
  font-size: 1rem;
  font-weight: 600;
  font-family: var(--font-sans);
  width: 100%;

  &:disabled { opacity: 0.6; cursor: not-allowed; }
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/modals/check-in-modal/
git commit -m "feat: add check-in modal"
```

---

## Task 22: Check-out modal

**Files:**
- Create: `src/components/modals/check-out-modal/CheckOutModal.tsx`
- Create: `src/components/modals/check-out-modal/CheckOutModal.module.scss`

- [ ] **Step 1: Create CheckOutModal**

```typescript
// src/components/modals/check-out-modal/CheckOutModal.tsx
"use client"
import { motion } from "motion/react"
import { useTranslations } from "next-intl"
import toast from "react-hot-toast"
import { useQueryClient } from "@tanstack/react-query"
import { useCheckOut, getGetAttendanceTodayQueryKey } from "@/src/api/generated/endpoints/attendance/attendance"
import { useUIStore } from "@/src/stores/ui-store"
import { ModalOverlay } from "@/src/components/ui/modal-overlay/ModalOverlay"
import { motionTokens, springs } from "@/src/lib/motion-tokens"
import scss from "./CheckOutModal.module.scss"

export function CheckOutModal() {
  const t = useTranslations("modals.checkOut")
  const closeModal = useUIStore((s) => s.closeModal)
  const queryClient = useQueryClient()
  const { mutateAsync, isPending } = useCheckOut()

  const handleCheckOut = async () => {
    try {
      await mutateAsync()
      await queryClient.invalidateQueries({ queryKey: getGetAttendanceTodayQueryKey() })
      toast.success(t("success"))
      closeModal()
    } catch {
      toast.error("Ошибка. Попробуйте ещё раз.")
    }
  }

  return (
    <ModalOverlay onClose={closeModal}>
      <div className={scss.content}>
        <div className={scss.icon}>→</div>
        <h2 className={scss.title}>{t("title")}</h2>
        <p className={scss.subtitle}>{t("subtitle")}</p>
        <motion.button
          className={scss.button}
          disabled={isPending}
          onClick={handleCheckOut}
          whileTap={{ scale: motionTokens.scale.press }}
          transition={springs.snappy}
        >
          {isPending ? "..." : t("button")}
        </motion.button>
      </div>
    </ModalOverlay>
  )
}
```

- [ ] **Step 2: Create CheckOutModal styles**

```scss
// src/components/modals/check-out-modal/CheckOutModal.module.scss
.content {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: var(--space-4);
  padding: var(--space-4) 0;
}

.icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--color-accent);
  color: #fff;
  font-size: 1.75rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.title {
  font-size: 1.375rem;
  font-weight: 700;
  color: var(--color-text);
}

.subtitle {
  font-size: 0.9375rem;
  color: var(--color-muted);
  max-width: 260px;
}

.button {
  margin-top: var(--space-2);
  padding: var(--space-4) var(--space-8);
  background: var(--color-accent);
  color: #fff;
  border-radius: var(--radius-md);
  font-size: 1rem;
  font-weight: 600;
  font-family: var(--font-sans);
  width: 100%;

  &:disabled { opacity: 0.6; cursor: not-allowed; }
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/modals/check-out-modal/
git commit -m "feat: add check-out modal"
```

---

## Task 23: Stats cards

**Files:**
- Create: `src/components/dashboard/stats-cards/StatsCards.tsx`
- Create: `src/components/dashboard/stats-cards/StatsCards.module.scss`

- [ ] **Step 1: Create StatsCards**

```typescript
// src/components/dashboard/stats-cards/StatsCards.tsx
"use client"
import { useState, useEffect } from "react"
import { motion } from "motion/react"
import { useTranslations } from "next-intl"
import { motionTokens } from "@/src/lib/motion-tokens"
import { motionConfig } from "@/src/lib/motion-config"
import type { StatsResponse } from "@/src/api/generated/models"
import scss from "./StatsCards.module.scss"

interface StatsCardsProps {
  stats: StatsResponse["stats"]
}

function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${h}ч ${m}м`
}

function formatTime(minutes: number | null): string {
  if (minutes === null) return "—"
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

const container = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06 } },
}

const item = {
  hidden:  { opacity: 0, y: motionTokens.distance.sm },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: motionTokens.duration.normal, ease: motionTokens.easing.smooth },
  },
}

export function StatsCards({ stats }: StatsCardsProps) {
  const t = useTranslations("dashboard")
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const cards = [
    { label: t("daysPresent"), value: stats?.presentDays ?? "—" },
    { label: t("totalHours"), value: stats ? formatMinutes(stats.totalMinutes) : "—" },
    { label: t("avgArrival"), value: formatTime(stats?.avgArrivalMinutes ?? null) },
    { label: t("shortDays"), value: stats?.shortDays ?? "—" },
    { label: t("streak"), value: `${stats?.streak ?? 0} д` },
  ]

  const animate = mounted && motionConfig.shouldAnimate()

  if (!animate) {
    return (
      <div className={scss.grid}>
        {cards.map((c) => (
          <div key={c.label} className={scss.card}>
            <span className={scss.value}>{c.value}</span>
            <span className={scss.label}>{c.label}</span>
          </div>
        ))}
      </div>
    )
  }

  return (
    <motion.div
      className={scss.grid}
      variants={container}
      initial="hidden"
      animate="visible"
    >
      {cards.map((c) => (
        <motion.div key={c.label} className={scss.card} variants={item}>
          <span className={scss.value}>{c.value}</span>
          <span className={scss.label}>{c.label}</span>
        </motion.div>
      ))}
    </motion.div>
  )
}
```

- [ ] **Step 2: Create StatsCards styles**

```scss
// src/components/dashboard/stats-cards/StatsCards.module.scss
.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--space-3);

  @media (min-width: 480px) {
    grid-template-columns: repeat(3, 1fr);
  }
}

.card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-4) var(--space-3);
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.value {
  font-size: 1.375rem;
  font-weight: 700;
  color: var(--color-text);
  line-height: 1;
}

.label {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--color-muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/dashboard/stats-cards/
git commit -m "feat: add stats cards with stagger animation"
```

---

## Task 24: Attendance calendar

**Files:**
- Create: `src/components/dashboard/attendance-calendar/AttendanceCalendar.tsx`
- Create: `src/components/dashboard/attendance-calendar/AttendanceCalendar.module.scss`

- [ ] **Step 1: Create AttendanceCalendar**

```typescript
// src/components/dashboard/attendance-calendar/AttendanceCalendar.tsx
"use client"
import { useTranslations } from "next-intl"
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay } from "date-fns"
import type { CalendarDay } from "@/src/api/generated/models"
import scss from "./AttendanceCalendar.module.scss"

interface AttendanceCalendarProps {
  calendar: CalendarDay[]
}

const STATUS_CLASS: Record<string, string> = {
  ok: scss.dayOk,
  short: scss.dayShort,
  no_checkout: scss.dayNoCheckout,
  open: scss.dayOpen,
}

export function AttendanceCalendar({ calendar }: AttendanceCalendarProps) {
  const t = useTranslations("dashboard")
  const today = new Date()
  const monthStart = startOfMonth(today)
  const monthEnd = endOfMonth(today)
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd })

  const startWeekday = (getDay(monthStart) + 6) % 7 // Mon=0

  const calendarMap = new Map(calendar.map((c) => [c.date, c]))

  return (
    <div className={scss.wrapper}>
      <h3 className={scss.heading}>{t("calendar")}</h3>
      <div className={scss.weekdays}>
        {["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map((d) => (
          <span key={d} className={scss.weekday}>{d}</span>
        ))}
      </div>
      <div className={scss.grid}>
        {Array.from({ length: startWeekday }).map((_, i) => (
          <div key={`empty-${i}`} className={scss.dayEmpty} />
        ))}
        {days.map((day) => {
          const key = format(day, "yyyy-MM-dd")
          const rec = calendarMap.get(key)
          const isToday = key === format(today, "yyyy-MM-dd")
          const statusClass = rec ? STATUS_CLASS[rec.status] : ""
          return (
            <div
              key={key}
              className={`${scss.day} ${statusClass} ${isToday ? scss.dayToday : ""}`}
              title={rec ? `${Math.floor((rec.workedMinutes ?? 0) / 60)}ч` : ""}
            >
              {day.getDate()}
            </div>
          )
        })}
      </div>
      <div className={scss.legend}>
        <span className={scss.legendItem}><span className={`${scss.dot} ${scss.dotOk}`}/>Полный день</span>
        <span className={scss.legendItem}><span className={`${scss.dot} ${scss.dotShort}`}/>Короткий</span>
        <span className={scss.legendItem}><span className={`${scss.dot} ${scss.dotNoCheckout}`}/>Не отмечен</span>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Create AttendanceCalendar styles**

```scss
// src/components/dashboard/attendance-calendar/AttendanceCalendar.module.scss
.wrapper {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.heading {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-text);
}

.weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}

.weekday {
  text-align: center;
  font-size: 0.6875rem;
  font-weight: 600;
  color: var(--color-muted);
  text-transform: uppercase;
  padding: var(--space-1) 0;
}

.grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 3px;
}

.day, .dayEmpty {
  aspect-ratio: 1;
  border-radius: var(--radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--color-muted);
  background: var(--color-surface);
}

.dayEmpty {
  background: transparent;
}

.dayToday {
  border: 1.5px solid var(--color-accent);
  color: var(--color-accent);
  font-weight: 700;
}

.dayOk {
  background: #D1FAE5;
  color: #065F46;
}

.dayShort {
  background: #FEF3C7;
  color: #92400E;
}

.dayNoCheckout {
  background: #FEE2E2;
  color: #991B1B;
}

.dayOpen {
  background: #E0E7FF;
  color: #3730A3;
}

.legend {
  display: flex;
  gap: var(--space-4);
  flex-wrap: wrap;
}

.legendItem {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  font-size: 0.75rem;
  color: var(--color-muted);
}

.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.dotOk { background: #059669; }
.dotShort { background: #D97706; }
.dotNoCheckout { background: #DC2626; }
```

- [ ] **Step 3: Commit**

```bash
git add src/components/dashboard/attendance-calendar/
git commit -m "feat: add attendance calendar component"
```

---

## Task 25: Weekly chart

**Files:**
- Create: `src/components/dashboard/week-chart/WeekChart.tsx`
- Create: `src/components/dashboard/week-chart/WeekChart.module.scss`

- [ ] **Step 1: Create WeekChart**

```typescript
// src/components/dashboard/week-chart/WeekChart.tsx
"use client"
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts"
import { useTranslations } from "next-intl"
import { format, parseISO } from "date-fns"
import type { WeekDay } from "@/src/api/generated/models"
import scss from "./WeekChart.module.scss"

interface WeekChartProps {
  weekChart: WeekDay[]
}

const DAY_LABELS = ["Пн","Вт","Ср","Чт","Пт","Сб","Вс"]

export function WeekChart({ weekChart }: WeekChartProps) {
  const t = useTranslations("dashboard")

  const data = weekChart.map((d, i) => ({
    name: DAY_LABELS[i] ?? d.day,
    hours: d.minutes ? +(d.minutes / 60).toFixed(1) : 0,
  }))

  return (
    <div className={scss.wrapper}>
      <h3 className={scss.heading}>{t("weekChart")}</h3>
      <div className={scss.chart}>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={data} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
            <XAxis
              dataKey="name"
              tick={{ fontSize: 12, fill: "var(--color-muted)", fontFamily: "var(--font-sans)" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "var(--color-muted)", fontFamily: "var(--font-sans)" }}
              axisLine={false}
              tickLine={false}
              unit="ч"
            />
            <Tooltip
              formatter={(value: number) => [`${value}ч`, "Часов"]}
              contentStyle={{
                border: "1px solid var(--color-border)",
                borderRadius: "8px",
                fontFamily: "var(--font-sans)",
                fontSize: "13px",
              }}
            />
            <Bar
              dataKey="hours"
              fill="var(--color-accent)"
              radius={[4, 4, 0, 0]}
              maxBarSize={40}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Create WeekChart styles**

```scss
// src/components/dashboard/week-chart/WeekChart.module.scss
.wrapper {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.heading {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-text);
}

.chart {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-4) var(--space-2) var(--space-2);
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/dashboard/week-chart/
git commit -m "feat: add weekly hours bar chart with recharts"
```

---

## Task 26: Teacher home page

**Files:**
- Create: `src/components/layout/header/Header.tsx`
- Create: `src/components/layout/header/Header.module.scss`
- Modify: `app/(site)/(home)/page.tsx`
- Create: `app/(site)/(home)/page.module.scss`

- [ ] **Step 1: Create Header**

```typescript
// src/components/layout/header/Header.tsx
"use client"
import { useTranslations, useLocale } from "next-intl"
import { motion } from "motion/react"
import { motionTokens, springs } from "@/src/lib/motion-tokens"
import scss from "./Header.module.scss"

export function Header() {
  const t = useTranslations("common")
  const locale = useLocale()

  const switchLocale = () => {
    const next = locale === "ru" ? "ky" : "ru"
    document.cookie = `NEXT_LOCALE=${next};path=/;max-age=31536000`
    window.location.reload()
  }

  return (
    <header className={scss.header}>
      <span className={scss.brand}>{t("appName")}</span>
      <motion.button
        className={scss.langBtn}
        onClick={switchLocale}
        whileTap={{ scale: motionTokens.scale.press }}
        transition={springs.snappy}
      >
        {locale === "ru" ? t("ky") : t("ru")}
      </motion.button>
    </header>
  )
}
```

- [ ] **Step 2: Create Header styles**

```scss
// src/components/layout/header/Header.module.scss
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-4) var(--space-5);
  border-bottom: 1px solid var(--color-border);
  background: var(--color-bg);
  position: sticky;
  top: 0;
  z-index: 10;
}

.brand {
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--color-text);
  letter-spacing: -0.02em;
}

.langBtn {
  padding: var(--space-1) var(--space-3);
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-sm);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-muted);
  background: var(--color-surface);
  cursor: pointer;
}
```

- [ ] **Step 3: Create Teacher page**

```typescript
// app/(site)/(home)/page.tsx
"use client"
import { useEffect } from "react"
import { AnimatePresence } from "motion/react"
import { useGetAttendanceToday } from "@/src/api/generated/endpoints/attendance/attendance"
import { useUIStore } from "@/src/stores/ui-store"
import { Header } from "@/src/components/layout/header/Header"
import { RegistrationModal } from "@/src/components/modals/registration-modal/RegistrationModal"
import { CheckInModal } from "@/src/components/modals/check-in-modal/CheckInModal"
import { CheckOutModal } from "@/src/components/modals/check-out-modal/CheckOutModal"
import { StatsCards } from "@/src/components/dashboard/stats-cards/StatsCards"
import { AttendanceCalendar } from "@/src/components/dashboard/attendance-calendar/AttendanceCalendar"
import { WeekChart } from "@/src/components/dashboard/week-chart/WeekChart"
import { Skeleton } from "@/src/components/ui/skeleton/Skeleton"
import { useGetStats } from "@/src/api/generated/endpoints/stats/stats"
import scss from "./page.module.scss"

export default function HomePage() {
  const { openModal, modal, closeModal } = useUIStore()
  const { data: todayData, isLoading: todayLoading, error: todayError } = useGetAttendanceToday()
  const { data: statsData, isLoading: statsLoading } = useGetStats()

  useEffect(() => {
    if (todayLoading) return

    if (todayError && (todayError as { status?: number }).status === 401) {
      openModal("registration")
      return
    }

    if (!todayData) return

    const rec = todayData.record
    if (!rec) {
      openModal("check-in")
    } else if (rec.checkInAt && !rec.checkOutAt) {
      openModal("check-out")
    }
  }, [todayData, todayLoading, todayError, openModal])

  return (
    <div className={scss.page}>
      <Header />
      <main className={scss.main}>
        {statsLoading ? (
          <div className={scss.skeletons}>
            <Skeleton height="80px" />
            <Skeleton height="80px" />
            <Skeleton height="80px" />
          </div>
        ) : statsData?.stats ? (
          <StatsCards stats={statsData.stats} />
        ) : null}

        {statsLoading ? (
          <Skeleton height="240px" />
        ) : statsData?.calendar ? (
          <AttendanceCalendar calendar={statsData.calendar} />
        ) : null}

        {statsLoading ? (
          <Skeleton height="200px" />
        ) : statsData?.weekChart ? (
          <WeekChart weekChart={statsData.weekChart} />
        ) : null}
      </main>

      <AnimatePresence mode="wait">
        {modal === "registration" && <RegistrationModal key="reg" />}
        {modal === "check-in" && <CheckInModal key="checkin" />}
        {modal === "check-out" && <CheckOutModal key="checkout" />}
      </AnimatePresence>
    </div>
  )
}
```

- [ ] **Step 4: Create page styles**

```scss
// app/(site)/(home)/page.module.scss
.page {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
}

.main {
  flex: 1;
  padding: var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  max-width: 600px;
  width: 100%;
  margin: 0 auto;
}

.skeletons {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--space-3);

  @media (min-width: 480px) {
    grid-template-columns: repeat(3, 1fr);
  }
}
```

- [ ] **Step 5: Verify page loads**

```bash
bun run dev
```

Open `http://localhost:3000` — should show registration modal for unauthenticated users.

- [ ] **Step 6: Commit**

```bash
git add app/(site)/(home)/ src/components/layout/header/
git commit -m "feat: add teacher home page with auto modal logic and dashboard"
```

---

## Task 27: Admin week table

**Files:**
- Create: `src/components/admin/week-table/WeekTable.tsx`
- Create: `src/components/admin/week-table/WeekTable.module.scss`

- [ ] **Step 1: Create WeekTable**

```typescript
// src/components/admin/week-table/WeekTable.tsx
"use client"
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
} from "@tanstack/react-table"
import { useTranslations } from "next-intl"
import { format, parseISO } from "date-fns"
import type { AdminWeekResponse } from "@/src/api/generated/models"
import scss from "./WeekTable.module.scss"

interface WeekTableProps {
  data: AdminWeekResponse
}

function fmtMinutes(minutes: number | null): string {
  if (minutes === null) return "—"
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m > 0 ? `${h}ч ${m}м` : `${h}ч`
}

export function WeekTable({ data }: WeekTableProps) {
  const t = useTranslations("admin")

  const columns: ColumnDef<AdminWeekResponse["rows"][0]>[] = [
    {
      id: "name",
      header: t("teacher"),
      accessorKey: "name",
    },
    ...data.days.map((day) => ({
      id: day,
      header: () => (
        <span>
          <span className={scss.dayLabel}>{format(parseISO(day), "EEE")}</span>
          <span className={scss.dayDate}>{format(parseISO(day), "d")}</span>
        </span>
      ),
      cell: ({ row }: { row: { original: AdminWeekResponse["rows"][0] } }) =>
        fmtMinutes(row.original.days[day] ?? null),
    })),
    {
      id: "total",
      header: t("total"),
      accessorFn: (row) => fmtMinutes(row.totalMinutes),
    },
  ]

  const table = useReactTable({
    data: data.rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  })

  return (
    <div className={scss.wrapper}>
      <table className={scss.table}>
        <thead>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((h) => (
                <th key={h.id} className={scss.th}>
                  {flexRender(h.column.columnDef.header, h.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className={scss.tr}>
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id} className={scss.td}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
```

- [ ] **Step 2: Create WeekTable styles**

```scss
// src/components/admin/week-table/WeekTable.module.scss
.wrapper {
  overflow-x: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  -webkit-overflow-scrolling: touch;
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
  white-space: nowrap;
}

.th {
  padding: var(--space-3) var(--space-4);
  text-align: left;
  font-weight: 600;
  font-size: 0.8125rem;
  color: var(--color-muted);
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
}

.tr {
  &:not(:last-child) td {
    border-bottom: 1px solid var(--color-border);
  }

  &:hover td {
    background: var(--color-surface);
  }
}

.td {
  padding: var(--space-3) var(--space-4);
  color: var(--color-text);
}

.dayLabel {
  display: block;
  font-weight: 600;
}

.dayDate {
  display: block;
  font-size: 0.75rem;
  color: var(--color-muted);
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/admin/week-table/
git commit -m "feat: add admin week table with @tanstack/react-table"
```

---

## Task 28: Copy button + Admin page

**Files:**
- Create: `src/components/admin/copy-button/CopyButton.tsx`
- Create: `src/components/admin/copy-button/CopyButton.module.scss`
- Create: `app/admin/page.tsx`
- Create: `app/admin/AdminClient.tsx`
- Create: `app/admin/page.module.scss`

- [ ] **Step 1: Create CopyButton**

```typescript
// src/components/admin/copy-button/CopyButton.tsx
"use client"
import { useState } from "react"
import { motion } from "motion/react"
import { useTranslations } from "next-intl"
import { motionTokens, springs } from "@/src/lib/motion-tokens"
import type { AdminWeekResponse } from "@/src/api/generated/models"
import scss from "./CopyButton.module.scss"

interface CopyButtonProps {
  data: AdminWeekResponse
}

export function CopyButton({ data }: CopyButtonProps) {
  const t = useTranslations("admin")
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    const header = ["Учитель", ...data.days, "Итого"].join("\t")
    const rows = data.rows.map((r) => {
      const dayCells = data.days.map((d) => {
        const m = r.days[d] ?? null
        if (m === null) return "—"
        const h = Math.floor(m / 60)
        const min = m % 60
        return min > 0 ? `${h}ч ${min}м` : `${h}ч`
      })
      const total = Math.floor(r.totalMinutes / 60)
      return [r.name, ...dayCells, `${total}ч`].join("\t")
    })
    const tsv = [header, ...rows].join("\n")
    await navigator.clipboard.writeText(tsv)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <motion.button
      className={`${scss.btn} ${copied ? scss.copied : ""}`}
      onClick={handleCopy}
      whileTap={{ scale: motionTokens.scale.press }}
      transition={springs.snappy}
    >
      {copied ? t("copied") : t("copyData")}
    </motion.button>
  )
}
```

- [ ] **Step 2: Create CopyButton styles**

```scss
// src/components/admin/copy-button/CopyButton.module.scss
.btn {
  padding: var(--space-3) var(--space-5);
  background: var(--color-text);
  color: #fff;
  border-radius: var(--radius-md);
  font-size: 0.875rem;
  font-weight: 600;
  font-family: var(--font-sans);
  cursor: pointer;
  transition: background 0.15s ease;

  &:hover {
    background: #1E293B;
  }
}

.copied {
  background: var(--color-success);

  &:hover {
    background: var(--color-success);
  }
}
```

- [ ] **Step 3: Create Admin page**

```typescript
// app/admin/page.tsx
import { redirect } from "next/navigation"
import { getSession } from "@/src/lib/session"
import { AdminClient } from "./AdminClient"

export default async function AdminPage() {
  const session = await getSession()
  if (!session.userId || session.role !== "admin") {
    redirect("/")
  }
  return <AdminClient />
}
```

- [ ] **Step 4: Create AdminClient**

```typescript
// app/admin/AdminClient.tsx
"use client"
import { useState } from "react"
import { useTranslations } from "next-intl"
import { motion } from "motion/react"
import { useGetAdminWeek } from "@/src/api/generated/endpoints/admin/admin"
import { WeekTable } from "@/src/components/admin/week-table/WeekTable"
import { CopyButton } from "@/src/components/admin/copy-button/CopyButton"
import { Header } from "@/src/components/layout/header/Header"
import { Skeleton } from "@/src/components/ui/skeleton/Skeleton"
import { motionTokens, springs } from "@/src/lib/motion-tokens"
import scss from "./page.module.scss"

export function AdminClient() {
  const t = useTranslations("admin")
  const [offset, setOffset] = useState(0)
  const { data, isLoading } = useGetAdminWeek({ offset })

  return (
    <div className={scss.page}>
      <Header />
      <main className={scss.main}>
        <div className={scss.toolbar}>
          <h1 className={scss.title}>{t("title")}</h1>
          <div className={scss.weekNav}>
            <motion.button
              className={scss.navBtn}
              onClick={() => setOffset((o) => o - 1)}
              whileTap={{ scale: motionTokens.scale.press }}
              transition={springs.snappy}
            >
              {t("prevWeek")}
            </motion.button>
            <span className={scss.weekLabel}>
              {data ? `${data.weekStart} – ${data.weekEnd}` : t("week")}
            </span>
            <motion.button
              className={scss.navBtn}
              onClick={() => setOffset((o) => o + 1)}
              disabled={offset >= 0}
              whileTap={{ scale: motionTokens.scale.press }}
              transition={springs.snappy}
            >
              {t("nextWeek")}
            </motion.button>
          </div>
        </div>

        {isLoading ? (
          <Skeleton height="300px" />
        ) : data ? (
          <>
            <WeekTable data={data} />
            <CopyButton data={data} />
          </>
        ) : null}
      </main>
    </div>
  )
}
```

- [ ] **Step 5: Create Admin page styles**

```scss
// app/admin/page.module.scss
.page {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
}

.main {
  flex: 1;
  padding: var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  max-width: 900px;
  width: 100%;
  margin: 0 auto;
}

.toolbar {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);

  @media (min-width: 600px) {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.title {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-text);
}

.weekNav {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.navBtn {
  padding: var(--space-2) var(--space-3);
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-sm);
  font-size: 0.8125rem;
  font-weight: 500;
  font-family: var(--font-sans);
  color: var(--color-text);
  background: var(--color-surface);
  cursor: pointer;

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
}

.weekLabel {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-muted);
  min-width: 160px;
  text-align: center;
}
```

- [ ] **Step 6: Commit**

```bash
git add app/admin/ src/components/admin/copy-button/
git commit -m "feat: add admin page with week table, week nav, and copy-to-clipboard"
```

---

## Task 29: PWA manifest

**Files:**
- Create: `public/manifest.json`
- Modify: `app/layout.tsx`

- [ ] **Step 1: Create manifest.json**

```json
// public/manifest.json
{
  "name": "Мектеп — Учёт прихода",
  "short_name": "Мектеп",
  "description": "Учёт прихода и ухода учителей",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#FFFFFF",
  "theme_color": "#3730A3",
  "icons": [
    {
      "src": "/icon-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/icon-512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

Add placeholder icons: create two simple 192×192 and 512×512 PNG files in `/public/`. At minimum add the link tag so the manifest is served.

- [ ] **Step 2: Add manifest link to layout**

```typescript
// app/layout.tsx — add inside metadata or as a separate <link>
export const metadata: Metadata = {
  title: "Мектеп",
  description: "Учёт прихода учителей",
  manifest: "/manifest.json",
  themeColor: "#3730A3",
}
```

- [ ] **Step 3: Commit**

```bash
git add public/manifest.json app/layout.tsx
git commit -m "feat: add PWA manifest"
```

---

## Task 30: Final verification

- [ ] **Step 1: Full dev smoke test**

```bash
bun run dev
```

Checklist:
- `http://localhost:3000` → shows registration modal for new user
- Register with phone + name → modal closes, dashboard loads with skeletons → data loads
- Re-load → shows check-in modal
- Click check-in → success toast → dashboard updates
- Re-load → shows check-out modal
- Click check-out → success toast → day summary shows
- Language switcher in header switches between RU and KY

- [ ] **Step 2: Test admin page**

Create an admin user manually via Prisma Studio or psql:
```bash
bunx prisma studio
```
Set `role = "admin"` for a user, then open `http://localhost:3000/admin`.

- [ ] **Step 3: Test cron endpoint**

```bash
curl -X POST http://localhost:3000/api/cron/auto-close \
  -H "Authorization: Bearer your-cron-secret"
```

Expected: `{"closed": N}`

- [ ] **Step 4: Build check**

```bash
bun run build
```

Expected: no TypeScript errors, successful build.

- [ ] **Step 5: Final commit**

```bash
git add -A
git commit -m "chore: final verification pass"
```

---

## Summary

| Task | What it produces |
|---|---|
| 1–2 | Dependencies + env |
| 3–4 | Prisma schema + migration |
| 5 | Prisma singleton + iron-session |
| 6–7 | SCSS design system + motion tokens |
| 8 | next-intl RU/KY |
| 9 | Zustand UI store |
| 10–17 | 8 API routes |
| 18 | openapi.json + Orval generation |
| 19 | ModalOverlay + Skeleton |
| 20–22 | 3 modals |
| 23–25 | Stats cards, calendar, chart |
| 26 | Teacher home page |
| 27–28 | Admin table, copy button, admin page |
| 29 | PWA manifest |
| 30 | Final verification |
