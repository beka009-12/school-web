# PIN Authentication Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace phone-only login with phone + 4-digit PIN, move auth to dedicated pages `/login` and `/register`, and support hardcoded admin credentials via env vars.

**Architecture:** Auth pages (`/login`, `/register`) are split into server components (session redirect guard) + client components (forms). The `PinInput` UI component handles 4-box PIN entry with auto-advance. `POST /api/register` and `POST /api/login` are updated to accept and verify PINs. The home page becomes a guarded server component that redirects unauthenticated users to `/login`.

**Tech Stack:** Next.js 16 App Router, Prisma 7 + Supabase, iron-session v8, bcryptjs, React Hook Form, SCSS modules, motion/react.

---

## File Map

| Action | File | Purpose |
|---|---|---|
| Install | — | bcryptjs + types |
| Modify | `.env` | Add ADMIN_PHONE, ADMIN_PIN |
| Modify | `app/api/register/route.ts` | Accept + hash PIN |
| Modify | `app/api/login/route.ts` | Verify PIN, admin env path |
| Create | `src/components/ui/pin-input/PinInput.tsx` | 4-box PIN input component |
| Create | `src/components/ui/pin-input/PinInput.module.scss` | PIN input styles |
| Create | `app/login/page.tsx` | Server guard → renders LoginClient |
| Create | `app/login/LoginClient.tsx` | Login form (phone + PIN) |
| Create | `app/login/page.module.scss` | Login page styles |
| Create | `app/register/page.tsx` | Server guard → renders RegisterClient |
| Create | `app/register/RegisterClient.tsx` | 2-step register form |
| Create | `app/register/page.module.scss` | Register page styles |
| Create | `app/(site)/(home)/HomeClient.tsx` | Moved from page.tsx (client dashboard) |
| Modify | `app/(site)/(home)/page.tsx` | Becomes server guard → renders HomeClient |
| Modify | `src/stores/ui-store.ts` | Remove "registration" modal type |
| Delete | `src/components/modals/registration-modal/RegistrationModal.tsx` | No longer needed |
| Delete | `src/components/modals/registration-modal/RegistrationModal.module.scss` | No longer needed |

---

### Task 1: Install bcryptjs and add env vars

**Files:**
- Modify: `.env`
- Run: `bun add bcryptjs && bun add -d @types/bcryptjs`

- [ ] **Step 1: Install bcryptjs**

```bash
cd /Users/bekbol/Desktop/school-web
bun add bcryptjs && bun add -d @types/bcryptjs
```

Expected: `bcryptjs` added to dependencies, `@types/bcryptjs` to devDependencies.

- [ ] **Step 2: Add admin credentials to `.env`**

Append to `.env`:

```env
# Admin credentials (set by school management)
ADMIN_PHONE=+996700000000
ADMIN_PIN=1234
```

Replace the values with real phone and PIN — these are examples.

- [ ] **Step 3: Verify TypeScript still compiles**

```bash
bunx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add package.json bun.lock
git commit -m "feat: add bcryptjs for PIN hashing"
```

---

### Task 2: Update `POST /api/register` to accept and hash PIN

**Files:**
- Modify: `app/api/register/route.ts`

- [ ] **Step 1: Rewrite the file**

```typescript
import { NextResponse } from "next/server"
import { z } from "zod"
import bcrypt from "bcryptjs"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"

const schema = z.object({
  phone:     z.string().min(10).max(20),
  firstName: z.string().min(1).max(50).trim(),
  lastName:  z.string().min(1).max(50).trim(),
  pin:       z.string().length(4).regex(/^\d{4}$/, "PIN must be 4 digits"),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const data = schema.parse(body)

    const existing = await prisma.user.findUnique({ where: { phone: data.phone } })
    if (existing) {
      return NextResponse.json({ error: "Phone already registered" }, { status: 409 })
    }

    const pinHash = await bcrypt.hash(data.pin, 10)

    const user = await prisma.user.create({
      data: {
        phone:     data.phone,
        firstName: data.firstName,
        lastName:  data.lastName,
        pin:       pinHash,
      },
    })

    const session = await getSession()
    session.userId = user.id
    session.role   = user.role
    await session.save()

    return NextResponse.json(
      { id: user.id, firstName: user.firstName, lastName: user.lastName, role: user.role },
      { status: 201 },
    )
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 })
    }
    console.error("[POST /api/register]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
```

- [ ] **Step 2: Verify**

```bash
bunx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add app/api/register/route.ts
git commit -m "feat: add PIN hashing to register API"
```

---

### Task 3: Update `POST /api/login` to verify PIN and support admin env path

**Files:**
- Modify: `app/api/login/route.ts`

- [ ] **Step 1: Rewrite the file**

```typescript
import { NextResponse } from "next/server"
import { z } from "zod"
import bcrypt from "bcryptjs"
import { prisma } from "@/src/lib/prisma"
import { getSession } from "@/src/lib/session"

const schema = z.object({
  phone: z.string().min(10).max(20),
  pin:   z.string().length(4).regex(/^\d{4}$/),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { phone, pin } = schema.parse(body)

    // Admin path — credentials from env, role always "admin"
    if (
      phone === process.env.ADMIN_PHONE &&
      pin   === process.env.ADMIN_PIN
    ) {
      const admin = await prisma.user.upsert({
        where:  { phone },
        update: { role: "admin" },
        create: { phone, firstName: "Admin", lastName: "School", role: "admin" },
      })
      const session = await getSession()
      session.userId = admin.id
      session.role   = "admin"
      await session.save()
      return NextResponse.json({ role: "admin" })
    }

    // Teacher path — verify bcrypt PIN
    const user = await prisma.user.findUnique({ where: { phone } })
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    if (!user.pin) {
      return NextResponse.json({ error: "PIN not set" }, { status: 401 })
    }

    const pinOk = await bcrypt.compare(pin, user.pin)
    if (!pinOk) {
      return NextResponse.json({ error: "Invalid PIN" }, { status: 401 })
    }

    const session = await getSession()
    session.userId = user.id
    session.role   = user.role
    await session.save()

    return NextResponse.json({ role: user.role })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 })
    }
    console.error("[POST /api/login]", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
```

- [ ] **Step 2: Verify**

```bash
bunx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add app/api/login/route.ts
git commit -m "feat: add PIN verification and admin env path to login API"
```

---

### Task 4: Create PinInput component

**Files:**
- Create: `src/components/ui/pin-input/PinInput.tsx`
- Create: `src/components/ui/pin-input/PinInput.module.scss`

- [ ] **Step 1: Create `PinInput.tsx`**

```typescript
"use client"
import { useRef } from "react"
import scss from "./PinInput.module.scss"

interface PinInputProps {
  value:    string
  onChange: (value: string) => void
  label?:   string
  error?:   string
}

export function PinInput({ value, onChange, label, error }: PinInputProps) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const digits = Array.from({ length: 4 }, (_, i) => value[i] ?? "")

  const handleChange = (i: number, raw: string) => {
    const digit = raw.replace(/\D/g, "").slice(-1)
    const next = digits.map((d, idx) => (idx === i ? digit : d)).join("")
    onChange(next)
    if (digit && i < 3) refs.current[i + 1]?.focus()
  }

  const handleKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      const next = digits.map((d, idx) => (idx === i - 1 ? "" : d)).join("")
      onChange(next)
      refs.current[i - 1]?.focus()
    }
  }

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    e.target.select()
  }

  return (
    <div className={scss.wrapper}>
      {label && <span className={scss.label}>{label}</span>}
      <div className={scss.boxes} role="group" aria-label={label}>
        {Array.from({ length: 4 }).map((_, i) => (
          <input
            key={i}
            ref={(el) => { refs.current[i] = el }}
            className={`${scss.box} ${error ? scss.boxError : ""} ${digits[i] ? scss.boxFilled : ""}`}
            type="password"
            inputMode="numeric"
            maxLength={1}
            value={digits[i]}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            onFocus={handleFocus}
            autoComplete="off"
          />
        ))}
      </div>
      {error && <span className={scss.error}>{error}</span>}
    </div>
  )
}
```

- [ ] **Step 2: Create `PinInput.module.scss`**

```scss
.wrapper {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.label {
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--color-muted);
}

.boxes {
  display: flex;
  gap: var(--space-3);
}

.box {
  width: 52px;
  height: 56px;
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  font-size: 1.5rem;
  font-weight: 700;
  font-family: var(--font-sans);
  text-align: center;
  color: var(--color-text);
  outline: none;
  transition: border-color 0.15s;
  -webkit-appearance: none;

  &:focus {
    border-color: var(--color-accent);
    background: var(--color-bg);
  }
}

.boxFilled {
  border-color: var(--color-accent);
}

.boxError {
  border-color: var(--color-error);
}

.error {
  font-size: 0.75rem;
  color: var(--color-error);
}
```

- [ ] **Step 3: Verify**

```bash
bunx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/ui/pin-input/
git commit -m "feat: add PinInput UI component"
```

---

### Task 5: Create `/login` page

**Files:**
- Create: `app/login/page.tsx`
- Create: `app/login/LoginClient.tsx`
- Create: `app/login/page.module.scss`

- [ ] **Step 1: Create server guard `app/login/page.tsx`**

```typescript
import { redirect } from "next/navigation"
import { getSession } from "@/src/lib/session"
import { LoginClient } from "./LoginClient"

export default async function LoginPage() {
  const session = await getSession()
  if (session.userId) redirect("/")
  return <LoginClient />
}
```

- [ ] **Step 2: Create `app/login/LoginClient.tsx`**

```typescript
"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "motion/react"
import axios from "axios"
import { PinInput } from "@/src/components/ui/pin-input/PinInput"
import { springs } from "@/src/lib/motion-tokens"
import scss from "./page.module.scss"

export function LoginClient() {
  const router = useRouter()
  const [phone,   setPhone]   = useState("")
  const [pin,     setPin]     = useState("")
  const [error,   setError]   = useState("")
  const [loading, setLoading] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pin.length < 4) { setError("Введите 4-значный PIN"); return }
    setLoading(true)
    setError("")
    try {
      const { data } = await axios.post<{ role: string }>("/api/login", { phone, pin })
      router.push(data.role === "admin" ? "/admin" : "/")
      router.refresh()
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } }).response?.status
      if (status === 404) setError("Аккаунт не найден. Проверьте номер.")
      else if (status === 401) setError("Неверный PIN-код.")
      else setError("Ошибка. Попробуйте ещё раз.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={scss.page}>
      <div className={scss.card}>
        <div className={scss.brand}>
          <div className={scss.logo}>М</div>
          <h1 className={scss.appName}>Мектеп</h1>
          <p className={scss.tagline}>Вход в аккаунт</p>
        </div>

        <form onSubmit={submit} className={scss.form}>
          <div className={scss.field}>
            <label className={scss.label}>Номер телефона</label>
            <input
              className={scss.input}
              type="tel"
              placeholder="+996 700 000000"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="tel"
            />
          </div>

          <PinInput value={pin} onChange={setPin} label="PIN-код" error={error} />

          <motion.button
            type="submit"
            className={scss.button}
            disabled={loading}
            whileTap={{ scale: 0.97 }}
            transition={springs.snappy}
          >
            {loading ? <span className={scss.spinner} /> : "Войти"}
          </motion.button>
        </form>

        <p className={scss.switchRow}>
          Нет аккаунта?{" "}
          <a href="/register" className={scss.switchLink}>
            Зарегистрироваться
          </a>
        </p>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Create `app/login/page.module.scss`**

```scss
.page {
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-5);
  background: var(--color-surface);
}

.card {
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-8) var(--space-6);
  width: 100%;
  max-width: 380px;
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  box-shadow: var(--shadow-md);
}

.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
}

.logo {
  width: 52px;
  height: 52px;
  border-radius: var(--radius-md);
  background: var(--color-accent);
  color: #fff;
  font-size: 1.5rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.appName {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-text);
  letter-spacing: -0.02em;
}

.tagline {
  font-size: 0.875rem;
  color: var(--color-muted);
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
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--color-muted);
}

.input {
  padding: 12px var(--space-4);
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: 1rem;
  font-family: var(--font-sans);
  color: var(--color-text);
  background: var(--color-surface);
  outline: none;
  transition: border-color 0.15s;
  -webkit-appearance: none;

  &:focus {
    border-color: var(--color-accent);
    background: var(--color-bg);
  }
}

.button {
  width: 100%;
  padding: 14px var(--space-6);
  background: var(--color-accent);
  color: #fff;
  border-radius: var(--radius-md);
  font-size: 1rem;
  font-weight: 600;
  font-family: var(--font-sans);
  cursor: pointer;
  border: none;
  min-height: 50px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 16px rgba(55, 48, 163, 0.18);
  transition: background 0.15s;
  margin-top: var(--space-1);

  &:hover:not(:disabled) { background: var(--color-accent-hover); }
  &:disabled { opacity: 0.6; cursor: not-allowed; }
}

.spinner {
  width: 20px;
  height: 20px;
  border: 2px solid rgba(255,255,255,0.35);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.65s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.switchRow {
  text-align: center;
  font-size: 0.8125rem;
  color: var(--color-muted);
}

.switchLink {
  font-weight: 600;
  color: var(--color-accent);
  text-decoration: none;

  &:hover { text-decoration: underline; }
}
```

- [ ] **Step 4: Verify**

```bash
bunx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add app/login/
git commit -m "feat: add /login page with phone + PIN form"
```

---

### Task 6: Create `/register` page (2-step)

**Files:**
- Create: `app/register/page.tsx`
- Create: `app/register/RegisterClient.tsx`
- Create: `app/register/page.module.scss`

- [ ] **Step 1: Create server guard `app/register/page.tsx`**

```typescript
import { redirect } from "next/navigation"
import { getSession } from "@/src/lib/session"
import { RegisterClient } from "./RegisterClient"

export default async function RegisterPage() {
  const session = await getSession()
  if (session.userId) redirect("/")
  return <RegisterClient />
}
```

- [ ] **Step 2: Create `app/register/RegisterClient.tsx`**

```typescript
"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "motion/react"
import axios from "axios"
import { PinInput } from "@/src/components/ui/pin-input/PinInput"
import { springs } from "@/src/lib/motion-tokens"
import scss from "./page.module.scss"

interface Step1 { phone: string; firstName: string; lastName: string }

export function RegisterClient() {
  const router = useRouter()

  const [step,    setStep]    = useState<1 | 2>(1)
  const [step1,   setStep1]   = useState<Step1>({ phone: "", firstName: "", lastName: "" })
  const [pin,     setPin]     = useState("")
  const [pinCfm,  setPinCfm]  = useState("")
  const [error,   setError]   = useState("")
  const [loading, setLoading] = useState(false)

  const goStep1 = (e: React.FormEvent) => {
    e.preventDefault()
    if (!step1.phone || !step1.firstName || !step1.lastName) {
      setError("Заполните все поля")
      return
    }
    setError("")
    setPin("")
    setPinCfm("")
    setStep(2)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pin.length < 4)    { setError("Введите 4-значный PIN"); return }
    if (pin !== pinCfm)    { setError("PIN-коды не совпадают"); return }
    setLoading(true)
    setError("")
    try {
      await axios.post("/api/register", { ...step1, pin })
      router.push("/")
      router.refresh()
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } }).response?.status
      if (status === 409) setError("Этот номер уже зарегистрирован")
      else setError("Ошибка регистрации. Попробуйте ещё раз.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={scss.page}>
      <div className={scss.card}>

        {/* Brand */}
        <div className={scss.brand}>
          <div className={scss.logo}>М</div>
          <h1 className={scss.appName}>Мектеп</h1>
        </div>

        {/* Step indicator */}
        <div className={scss.steps}>
          <div className={`${scss.step} ${step >= 1 ? scss.stepActive : ""}`}>1</div>
          <div className={scss.stepLine} />
          <div className={`${scss.step} ${step === 2 ? scss.stepActive : ""}`}>2</div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {step === 1 && (
            <motion.form
              key="step1"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className={scss.form}
              onSubmit={goStep1}
            >
              <p className={scss.stepTitle}>Ваши данные</p>

              {(["phone", "firstName", "lastName"] as const).map((field) => (
                <div key={field} className={scss.field}>
                  <label className={scss.label}>
                    {{ phone: "Номер телефона", firstName: "Имя", lastName: "Фамилия" }[field]}
                  </label>
                  <input
                    className={scss.input}
                    type={field === "phone" ? "tel" : "text"}
                    placeholder={field === "phone" ? "+996 700 000000" : ""}
                    value={step1[field]}
                    onChange={(e) => setStep1((s) => ({ ...s, [field]: e.target.value }))}
                    autoComplete={field === "phone" ? "tel" : field}
                  />
                </div>
              ))}

              {error && <span className={scss.error}>{error}</span>}

              <motion.button
                type="submit"
                className={scss.button}
                whileTap={{ scale: 0.97 }}
                transition={springs.snappy}
              >
                Далее →
              </motion.button>
            </motion.form>
          )}

          {step === 2 && (
            <motion.form
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className={scss.form}
              onSubmit={submit}
            >
              <p className={scss.stepTitle}>Придумайте PIN-код</p>

              <PinInput value={pin} onChange={setPin} label="Введите PIN" />
              <PinInput value={pinCfm} onChange={setPinCfm} label="Повторите PIN" />

              {error && <span className={scss.error}>{error}</span>}

              <motion.button
                type="submit"
                className={scss.button}
                disabled={loading}
                whileTap={{ scale: 0.97 }}
                transition={springs.snappy}
              >
                {loading ? <span className={scss.spinner} /> : "Зарегистрироваться"}
              </motion.button>

              <button
                type="button"
                className={scss.backBtn}
                onClick={() => { setStep(1); setError("") }}
              >
                ← Назад
              </button>
            </motion.form>
          )}
        </AnimatePresence>

        <p className={scss.switchRow}>
          Уже есть аккаунт?{" "}
          <a href="/login" className={scss.switchLink}>Войти</a>
        </p>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Create `app/register/page.module.scss`**

Same styles as `app/login/page.module.scss` with additions for step indicator:

```scss
.page {
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-5);
  background: var(--color-surface);
}

.card {
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-8) var(--space-6);
  width: 100%;
  max-width: 380px;
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  box-shadow: var(--shadow-md);
}

.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
}

.logo {
  width: 52px;
  height: 52px;
  border-radius: var(--radius-md);
  background: var(--color-accent);
  color: #fff;
  font-size: 1.5rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.appName {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-text);
  letter-spacing: -0.02em;
}

/* ── Steps indicator ── */

.steps {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
}

.step {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1.5px solid var(--color-border);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--color-muted);
  transition: all 0.2s;
}

.stepActive {
  background: var(--color-accent);
  border-color: var(--color-accent);
  color: #fff;
}

.stepLine {
  flex: 1;
  max-width: 48px;
  height: 1.5px;
  background: var(--color-border);
}

/* ── Form ── */

.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.stepTitle {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-text);
  margin-bottom: var(--space-1);
}

.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.label {
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--color-muted);
}

.input {
  padding: 12px var(--space-4);
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: 1rem;
  font-family: var(--font-sans);
  color: var(--color-text);
  background: var(--color-surface);
  outline: none;
  transition: border-color 0.15s;
  -webkit-appearance: none;

  &:focus {
    border-color: var(--color-accent);
    background: var(--color-bg);
  }
}

.error {
  font-size: 0.75rem;
  color: var(--color-error);
}

.button {
  width: 100%;
  padding: 14px var(--space-6);
  background: var(--color-accent);
  color: #fff;
  border-radius: var(--radius-md);
  font-size: 1rem;
  font-weight: 600;
  font-family: var(--font-sans);
  cursor: pointer;
  border: none;
  min-height: 50px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 16px rgba(55, 48, 163, 0.18);
  transition: background 0.15s;
  margin-top: var(--space-1);

  &:hover:not(:disabled) { background: var(--color-accent-hover); }
  &:disabled { opacity: 0.6; cursor: not-allowed; }
}

.backBtn {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-muted);
  font-family: var(--font-sans);
  text-align: center;
  padding: 0;

  &:hover { color: var(--color-text); }
}

.spinner {
  width: 20px;
  height: 20px;
  border: 2px solid rgba(255,255,255,0.35);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.65s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.switchRow {
  text-align: center;
  font-size: 0.8125rem;
  color: var(--color-muted);
}

.switchLink {
  font-weight: 600;
  color: var(--color-accent);
  text-decoration: none;

  &:hover { text-decoration: underline; }
}
```

- [ ] **Step 4: Verify**

```bash
bunx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add app/register/
git commit -m "feat: add /register page with 2-step form and PIN setup"
```

---

### Task 7: Protect home page and extract HomeClient

**Files:**
- Modify: `app/(site)/(home)/page.tsx` — becomes server guard
- Create: `app/(site)/(home)/HomeClient.tsx` — client dashboard

- [ ] **Step 1: Create `HomeClient.tsx`** — copy current `page.tsx` content but:
  - Remove `RegistrationModal` import
  - Change `openModal("registration")` to `router.push("/login")` (needs `useRouter`)
  - Remove `modal === "registration"` branch from `AnimatePresence`
  - Export as named `HomeClient` function

```typescript
"use client"
import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { AnimatePresence } from "motion/react"
import { useGetAttendanceToday } from "@/src/api/generated/endpoints/attendance/attendance"
import { useGetStats } from "@/src/api/generated/endpoints/stats/stats"
import { useUIStore } from "@/src/stores/ui-store"
import { Header } from "@/src/components/layout/header/Header"
import { ProfileHero } from "@/src/components/layout/profile-hero/ProfileHero"
import { CheckInModal } from "@/src/components/modals/check-in-modal/CheckInModal"
import { CheckOutModal } from "@/src/components/modals/check-out-modal/CheckOutModal"
import { StatsCards } from "@/src/components/dashboard/stats-cards/StatsCards"
import { AttendanceCalendar } from "@/src/components/dashboard/attendance-calendar/AttendanceCalendar"
import { WeekChart } from "@/src/components/dashboard/week-chart/WeekChart"
import { Skeleton } from "@/src/components/ui/skeleton/Skeleton"
import scss from "./page.module.scss"

export function HomeClient() {
  const router   = useRouter()
  const heroRef  = useRef<HTMLDivElement>(null)
  const { openModal, modal } = useUIStore()

  const { data: todayData, isLoading: todayLoading, error: todayError } = useGetAttendanceToday()
  const { data: statsData, isLoading: statsLoading } = useGetStats()

  useEffect(() => {
    if (todayLoading) return
    if (todayError) {
      const status = (todayError as { response?: { status?: number } }).response?.status
      if (status === 401) { router.push("/login"); return }
    }
    if (!todayData) return
    const rec = todayData.record
    if (!rec)                            openModal("check-in")
    else if (rec.checkInAt && !rec.checkOutAt) openModal("check-out")
  }, [todayData, todayLoading, todayError, openModal, router])

  const stats = statsData?.stats

  return (
    <>
      <Header heroRef={heroRef} />
      <div className={scss.page}>
        <div ref={heroRef}>
          <ProfileHero />
        </div>
        <main className={scss.main}>
          {statsLoading ? (
            <div className={scss.skeletons}>
              <Skeleton height="80px" />
              <Skeleton height="80px" />
              <Skeleton height="80px" />
              <Skeleton height="80px" />
            </div>
          ) : stats ? (
            <StatsCards stats={{
              presentDays:       stats.presentDays       ?? 0,
              totalMinutes:      stats.totalMinutes      ?? 0,
              shortDays:         stats.shortDays         ?? 0,
              avgArrivalMinutes: stats.avgArrivalMinutes ?? null,
              streak:            stats.streak            ?? 0,
            }} />
          ) : null}

          {statsLoading ? (
            <Skeleton height="260px" />
          ) : statsData?.calendar ? (
            <AttendanceCalendar calendar={statsData.calendar.map((c) => ({
              date:          c.date   ?? "",
              status:        c.status ?? "",
              workedMinutes: c.workedMinutes,
            }))} />
          ) : null}

          {statsLoading ? (
            <Skeleton height="200px" />
          ) : statsData?.weekChart ? (
            <WeekChart weekChart={statsData.weekChart.map((w) => ({
              day:     w.day     ?? "",
              minutes: w.minutes ?? 0,
            }))} />
          ) : null}
        </main>
      </div>

      <AnimatePresence mode="wait">
        {modal === "check-in"  && <CheckInModal  key="checkin" />}
        {modal === "check-out" && <CheckOutModal key="checkout" />}
      </AnimatePresence>
    </>
  )
}
```

- [ ] **Step 2: Rewrite `app/(site)/(home)/page.tsx`**

```typescript
import { redirect } from "next/navigation"
import { getSession } from "@/src/lib/session"
import { HomeClient } from "./HomeClient"

export default async function HomePage() {
  const session = await getSession()
  if (!session.userId) redirect("/login")
  return <HomeClient />
}
```

- [ ] **Step 3: Verify**

```bash
bunx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add "app/(site)/(home)/"
git commit -m "feat: protect home page with session guard, extract HomeClient"
```

---

### Task 8: Cleanup — remove RegistrationModal and update UIStore

**Files:**
- Delete: `src/components/modals/registration-modal/RegistrationModal.tsx`
- Delete: `src/components/modals/registration-modal/RegistrationModal.module.scss`
- Modify: `src/stores/ui-store.ts`

- [ ] **Step 1: Delete RegistrationModal files**

```bash
rm src/components/modals/registration-modal/RegistrationModal.tsx
rm src/components/modals/registration-modal/RegistrationModal.module.scss
```

- [ ] **Step 2: Update `src/stores/ui-store.ts`** — remove `"registration"` type

```typescript
import { create } from "zustand"

export type ModalType = "check-in" | "check-out" | null

interface UIStore {
  modal:      ModalType
  openModal:  (modal: ModalType) => void
  closeModal: () => void
}

export const useUIStore = create<UIStore>((set) => ({
  modal:      null,
  openModal:  (modal) => set({ modal }),
  closeModal: () => set({ modal: null }),
}))
```

- [ ] **Step 3: Verify**

```bash
bunx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/stores/ui-store.ts
git rm src/components/modals/registration-modal/RegistrationModal.tsx
git rm src/components/modals/registration-modal/RegistrationModal.module.scss
git commit -m "chore: remove RegistrationModal, trim UIStore modal types"
```

---

### Task 9: Clear DB and smoke test

**Files:** none

- [ ] **Step 1: Clear existing users and attendance via Prisma Studio or SQL**

Open Prisma Studio:
```bash
bunx prisma studio
```

Delete all rows in `Attendance` first, then all rows in `User`. (Attendance has a foreign key to User, so order matters.)

Or run via SQL in Supabase dashboard:
```sql
TRUNCATE "Attendance", "User" RESTART IDENTITY CASCADE;
```

- [ ] **Step 2: Start dev server**

```bash
bun run dev
```

- [ ] **Step 3: Test registration flow**

1. Open `localhost:3000` → should redirect to `localhost:3000/login`
2. Click "Зарегистрироваться" → goes to `/register`
3. Fill Step 1: phone `+996700000001`, firstName `Иван`, lastName `Иванов` → click "Далее"
4. Step 2 appears: enter PIN `1234` in first box, `1234` in second → click "Зарегистрироваться"
5. Should redirect to `/` and show teacher dashboard

- [ ] **Step 4: Test login flow**

1. Clear session: DevTools → Application → Cookies → delete `school_session`
2. Open `localhost:3000` → redirects to `/login`
3. Enter phone `+996700000001` + PIN `1234` → click "Войти"
4. Should redirect to `/` and show dashboard

- [ ] **Step 5: Test admin login**

1. Clear session cookie
2. Open `localhost:3000/login`
3. Enter `ADMIN_PHONE` + `ADMIN_PIN` from `.env` → click "Войти"
4. Should redirect to `/admin`

- [ ] **Step 6: Test wrong PIN**

1. On `/login`, enter correct phone but wrong PIN `9999` → should show "Неверный PIN-код."

- [ ] **Step 7: Test PIN mismatch on register**

1. Go to `/register`, fill step 1, then enter PIN `1234` and confirm `4321` → should show "PIN-коды не совпадают"

- [ ] **Step 8: Commit**

```bash
git add .
git commit -m "feat: complete PIN auth — pages, API, guards, cleanup"
```
