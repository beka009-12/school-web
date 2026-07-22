# Strict Geolocation Check-in Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make check-in hard-blocked by geolocation — reject `far` and `no_geo`, and show the teacher an inline warning that they must be on school grounds.

**Architecture:** Enforcement lives on the server (source of truth). A pure `evaluateGeo()` in `src/lib/geo.ts` returns `ok | far | no_geo` using an accuracy buffer; the check-in route returns `403 { error: "geo_far" | "geo_no_geo" }` and does not create a record. The client parses that error and renders an inline warning with a retry button.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript (strict), Zod, Prisma, next-intl, react-hot-toast, axios, Bun (package manager + built-in test runner).

## Global Constraints

- No `any`. Use `unknown` + narrowing where needed. (from CLAUDE.md)
- `async/await` only — no `.then().catch()`. (from CLAUDE.md)
- Always type props / API responses / state with interfaces or types. (from CLAUDE.md)
- Conventional Commits, English only, one logical change per commit. (from CLAUDE.md)
- Follow existing repo conventions: component files are PascalCase (`CheckInModal.tsx`) — do **not** rename existing files.
- Enforcement is server-side; the client only reflects the server's decision.
- Accuracy buffer: a position is `ok` when `distanceM - (accuracy ?? 0) <= radiusM`.
- Fail-open when `getSchoolGeo()` is `null` (config missing) — create the record without geo, log a warning.
- Error body is the machine-readable `error` string only; no exact distance is returned to the client.
- i18n keys must be added to **both** `src/i18n/ru.json` and `src/i18n/ky.json`.

---

### Task 1: `evaluateGeo` in `src/lib/geo.ts`

Replace the dead `checkGeoStatus` with a tested `evaluateGeo` that both the route and (indirectly) tests rely on.

**Files:**
- Modify: `src/lib/geo.ts` (remove `checkGeoStatus` at lines 46-56; add `GeoReading`, `GeoEvaluation`, `evaluateGeo`)
- Test: `src/lib/geo.test.ts` (create)

**Interfaces:**
- Consumes: existing `GeoPoint`, `SchoolGeo`, `GeoStatus`, `distanceMeters` from `src/lib/geo.ts`.
- Produces:
  - `interface GeoReading extends GeoPoint { accuracy?: number | null }`
  - `interface GeoEvaluation { status: GeoStatus; distanceM: number | null }`
  - `function evaluateGeo(userGeo: GeoReading | null, school: SchoolGeo): GeoEvaluation`

- [ ] **Step 1: Write the failing test**

Create `src/lib/geo.test.ts`:

```ts
import { test, expect } from "bun:test"
import { evaluateGeo, type SchoolGeo } from "./geo"

const school: SchoolGeo = { lat: 40.203969, lng: 71.684929, radiusM: 200 }

test("inside radius → ok", () => {
  const r = evaluateGeo({ lat: 40.203969, lng: 71.684929 }, school)
  expect(r.status).toBe("ok")
  expect(r.distanceM).toBe(0)
})

test("outside radius, no accuracy → far", () => {
  // ~1.1 km north of the school
  const r = evaluateGeo({ lat: 40.213969, lng: 71.684929 }, school)
  expect(r.status).toBe("far")
})

test("outside radius but within accuracy buffer → ok", () => {
  // ~300 m north: far without buffer, ok once accuracy 200 is subtracted
  const bare = evaluateGeo({ lat: 40.206669, lng: 71.684929 }, school)
  expect(bare.status).toBe("far")
  const buffered = evaluateGeo({ lat: 40.206669, lng: 71.684929, accuracy: 200 }, school)
  expect(buffered.status).toBe("ok")
})

test("clearly outside even with buffer → far", () => {
  const r = evaluateGeo({ lat: 40.213969, lng: 71.684929, accuracy: 200 }, school)
  expect(r.status).toBe("far")
})

test("null user geo → no_geo", () => {
  const r = evaluateGeo(null, school)
  expect(r.status).toBe("no_geo")
  expect(r.distanceM).toBeNull()
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `bun test src/lib/geo.test.ts`
Expected: FAIL — `evaluateGeo` is not exported from `./geo` (import/type error).

- [ ] **Step 3: Implement `evaluateGeo` and remove `checkGeoStatus`**

In `src/lib/geo.ts`, delete the entire `checkGeoStatus` block (lines 46-56, including its `/** ... */` comment) and append:

```ts
export interface GeoReading extends GeoPoint {
  accuracy?: number | null;
}

export interface GeoEvaluation {
  status: GeoStatus;
  distanceM: number | null;
}

/** Оценка положения относительно школы с учётом погрешности GPS (accuracy как буфер) */
export function evaluateGeo(
  userGeo: GeoReading | null,
  school: SchoolGeo,
): GeoEvaluation {
  if (!userGeo) return { status: "no_geo", distanceM: null };

  const distanceM = distanceMeters(userGeo, school);
  const effective = distanceM - (userGeo.accuracy ?? 0);
  return { status: effective <= school.radiusM ? "ok" : "far", distanceM };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `bun test src/lib/geo.test.ts`
Expected: PASS — 5 tests pass.

- [ ] **Step 5: Verify no dangling references to the removed function**

Run: `grep -rn "checkGeoStatus" src app` (from repo root)
Expected: no output (the function was dead code and is fully removed).

- [ ] **Step 6: Commit**

```bash
git add src/lib/geo.ts src/lib/geo.test.ts
git commit -m "feat: add evaluateGeo with accuracy buffer, replace dead checkGeoStatus"
```

---

### Task 2: Enforce geo in the check-in route

**Files:**
- Modify: `app/api/attendance/check-in/route.ts` (import line 7; geo block lines 40-54)

**Interfaces:**
- Consumes: `getSchoolGeo`, `evaluateGeo`, `GeoReading` from `src/lib/geo.ts`.
- Produces: `POST /api/attendance/check-in` now returns `403 { error: "geo_far" }` or `403 { error: "geo_no_geo" }` when blocked; `201 { record }` on success (unchanged shape).

- [ ] **Step 1: Update the import**

In `app/api/attendance/check-in/route.ts`, replace line 7:

```ts
import { getSchoolGeo, distanceMeters } from "@/src/lib/geo"
```

with:

```ts
import { getSchoolGeo, evaluateGeo, type GeoReading } from "@/src/lib/geo"
```

- [ ] **Step 2: Replace the geo block with hard enforcement**

Replace the block at lines 40-54 (from the `// Гео — мягкая проверка` comment through the closing brace of the `if (school) { ... }`) with:

```ts
    // Гео — жёсткая проверка: вне радиуса или без координат отметка блокируется.
    // Источник правды — сервер; при отсутствии конфигурации школы проверка отключена.
    const school = getSchoolGeo()
    const geoFields: GeoFields = {}
    if (!school) {
      console.warn("[check-in] SCHOOL_LAT/LNG not configured — geo enforcement disabled")
    } else {
      const userGeo: GeoReading | null =
        geo?.lat != null && geo?.lng != null
          ? { lat: geo.lat, lng: geo.lng, accuracy: geo.accuracy ?? null }
          : null

      const { status, distanceM } = evaluateGeo(userGeo, school)

      if (status === "no_geo") {
        return NextResponse.json({ error: "geo_no_geo" }, { status: 403 })
      }
      if (status === "far") {
        return NextResponse.json({ error: "geo_far" }, { status: 403 })
      }

      if (userGeo) {
        geoFields.geoLat = userGeo.lat
        geoFields.geoLng = userGeo.lng
        geoFields.geoAccuracyM = userGeo.accuracy != null ? Math.round(userGeo.accuracy) : null
        geoFields.geoDistanceM = distanceM ?? undefined
        geoFields.geoStatus = "ok"
      }
    }
```

The `GeoFields` interface (lines 18-24) and the `...geoFields` spread into `prisma.attendance.create` (line 73) are unchanged.

- [ ] **Step 3: Type-check**

Run: `bunx tsc --noEmit -p tsconfig.json`
Expected: PASS — no type errors (`distanceMeters` is no longer imported/used; `evaluateGeo`/`GeoReading` resolve).

- [ ] **Step 4: Lint**

Run: `bun run lint`
Expected: PASS — no new lint errors in `route.ts`.

- [ ] **Step 5: Manual smoke (running app)**

Start dev: `bun run dev`. With a logged-in teacher on `localhost` (secure context):
- Deny location in the browser → check-in returns 403; network tab shows `{ "error": "geo_no_geo" }`; no attendance row created.
- (Optional, via devtools override / far coordinates) location far from school → `{ "error": "geo_far" }`.
- Location within the school radius → `201` with the record.

Expected: blocked cases return 403 and create no record; on-site succeeds.

- [ ] **Step 6: Commit**

```bash
git add app/api/attendance/check-in/route.ts
git commit -m "feat: block check-in when outside school radius or without location"
```

---

### Task 3: Inline warning in the check-in modal

**Files:**
- Modify: `src/i18n/ru.json` (`modals.checkIn` block, lines 31-37)
- Modify: `src/i18n/ky.json` (`modals.checkIn` block, lines 31-37)
- Modify: `src/components/modals/check-in-modal/CheckInModal.module.scss` (add `.warning`)
- Modify: `src/components/modals/check-in-modal/CheckInModal.tsx` (full replacement below)

**Interfaces:**
- Consumes: `403 { error: "geo_far" | "geo_no_geo" }` from Task 2; new i18n keys `modals.checkIn.geoFar` / `modals.checkIn.geoNoGeo`.
- Produces: (UI only — no downstream consumers).

- [ ] **Step 1: Add Russian i18n keys**

In `src/i18n/ru.json`, replace the `checkIn` block (lines 31-37):

```json
    "checkIn": {
      "title": "Я пришёл",
      "subtitle": "Отметьте ваш приход в школу",
      "button": "Отметить приход",
      "success": "Приход отмечен",
      "hint": "Время отметится автоматически. Кнопка «Я ушёл» появится на дашборде."
    },
```

with:

```json
    "checkIn": {
      "title": "Я пришёл",
      "subtitle": "Отметьте ваш приход в школу",
      "button": "Отметить приход",
      "success": "Приход отмечен",
      "hint": "Время отметится автоматически. Кнопка «Я ушёл» появится на дашборде.",
      "geoFar": "Вы вне территории школы. Отметиться можно только находясь на территории школы.",
      "geoNoGeo": "Не удалось определить ваше местоположение. Разрешите доступ к геолокации и попробуйте снова."
    },
```

- [ ] **Step 2: Add Kyrgyz i18n keys**

In `src/i18n/ky.json`, replace the `checkIn` block (lines 31-37):

```json
    "checkIn": {
      "title": "Мен келдим",
      "subtitle": "Мектепке келгениңизди белгилеңиз",
      "button": "Келгенди белгилөө",
      "success": "Келгени белгиленди",
      "hint": "Убакыт автоматтык түрдө белгиленет. «Мен кеттим» баскычы дашбордда пайда болот."
    },
```

with:

```json
    "checkIn": {
      "title": "Мен келдим",
      "subtitle": "Мектепке келгениңизди белгилеңиз",
      "button": "Келгенди белгилөө",
      "success": "Келгени белгиленди",
      "hint": "Убакыт автоматтык түрдө белгиленет. «Мен кеттим» баскычы дашбордда пайда болот.",
      "geoFar": "Сиз мектептин аймагында эмессиз. Белгилөө үчүн мектеп аймагында болушуңуз керек.",
      "geoNoGeo": "Жайгашкан жериңизди аныктоо мүмкүн болбоду. Геолокацияга уруксат берип, кайра аракет кылыңыз."
    },
```

- [ ] **Step 3: Add the `.warning` style**

In `src/components/modals/check-in-modal/CheckInModal.module.scss`, add at the end of the file:

```scss
/* ── Geo warning ──────────────── */

.warning {
  width: 100%;
  max-width: 300px;
  background: var(--color-error-soft);
  color: var(--color-error);
  border-radius: 12px;
  padding: 12px 14px;
  font-size: 0.82rem;
  line-height: 1.45;
  text-align: center;
}
```

- [ ] **Step 4: Replace the modal component**

Overwrite `src/components/modals/check-in-modal/CheckInModal.tsx` with:

```tsx
"use client"
import { useState, useEffect } from "react"
import { motion } from "motion/react"
import { useTranslations } from "next-intl"
import toast from "react-hot-toast"
import axios from "axios"
import { useQueryClient } from "@tanstack/react-query"
import { format } from "date-fns"
import { ru } from "date-fns/locale"
import { formatInTimeZone } from "date-fns-tz"
import { useCheckIn, getGetAttendanceTodayQueryKey } from "@/src/api/generated/endpoints/attendance/attendance"
import type { CheckInRequest } from "@/src/api/generated/models"
import { useMe } from "@/src/api/use-me"
import { useUIStore } from "@/src/stores/ui-store"
import { ModalOverlay } from "@/src/components/ui/modal-overlay/ModalOverlay"
import { SCHOOL_TZ } from "@/src/lib/date-helpers"
import { springs } from "@/src/lib/motion-tokens"
import scss from "./CheckInModal.module.scss"

type GeoError = "geo_far" | "geo_no_geo"

// Гео — мягко на клиенте: отказ/таймаут не блокируют запрос, решает сервер
function getPosition(): Promise<CheckInRequest | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(null)
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
      }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    )
  })
}

function parseGeoError(err: unknown): GeoError | null {
  if (!axios.isAxiosError(err)) return null
  const code = (err.response?.data as { error?: string } | undefined)?.error
  return code === "geo_far" || code === "geo_no_geo" ? code : null
}

export function CheckInModal() {
  const t          = useTranslations("modals.checkIn")
  const td         = useTranslations("dashboard")
  const closeModal = useUIStore((s) => s.closeModal)
  const qc         = useQueryClient()
  const { mutateAsync, isPending } = useCheckIn()
  const { data: meData } = useMe()

  const [locating, setLocating] = useState(false)
  const [geoError, setGeoError] = useState<GeoError | null>(null)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const timeStr = formatInTimeZone(now, SCHOOL_TZ, "HH:mm")
  const dateStr = format(now, "EEEE, d MMMM", { locale: ru })

  const hour = now.getHours()
  const greeting =
    hour < 12 ? td("greetingMorning") :
    hour < 17 ? td("greetingDay") :
    td("greetingEvening")

  const firstName = meData?.user?.firstName

  const handleCheckIn = async () => {
    setGeoError(null)
    setLocating(true)
    const geo = await getPosition()
    setLocating(false)
    try {
      await mutateAsync({ data: geo })
      await qc.invalidateQueries({ queryKey: getGetAttendanceTodayQueryKey() })
      toast.success(`${t("success")} — ${timeStr}`)
      closeModal()
    } catch (err) {
      const code = parseGeoError(err)
      if (code) {
        setGeoError(code)
      } else {
        toast.error("Ошибка. Попробуйте ещё раз.")
      }
    }
  }

  return (
    <ModalOverlay onClose={closeModal}>
      <div className={scss.content}>

        <div className={scss.head}>
          <span className={scss.meta}>{dateStr} · {timeStr}</span>
          <span className={scss.title}>
            {firstName ? `${greeting}, ${firstName}!` : greeting}
          </span>
        </div>

        <motion.button
          className={scss.circle}
          disabled={isPending || locating}
          onClick={handleCheckIn}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          transition={springs.snappy}
        >
          {isPending || locating ? (
            <span className={scss.spinner} />
          ) : (
            <>
              <span className={scss.check}>✓</span>
              <span>{t("title")}</span>
            </>
          )}
        </motion.button>

        {geoError && (
          <p className={scss.warning} role="alert">
            {geoError === "geo_far" ? t("geoFar") : t("geoNoGeo")}
          </p>
        )}

        <p className={scss.hint}>{t("hint")}</p>

      </div>
    </ModalOverlay>
  )
}
```

- [ ] **Step 5: Validate JSON**

Run: `bunx tsc --noEmit -p tsconfig.json`
Expected: PASS — types resolve, `t("geoFar")`/`t("geoNoGeo")` are valid (next-intl accepts any string key).

Run: `node -e "JSON.parse(require('fs').readFileSync('src/i18n/ru.json','utf8')); JSON.parse(require('fs').readFileSync('src/i18n/ky.json','utf8')); console.log('json ok')"`
Expected: `json ok` (both files are valid JSON — no trailing-comma mistakes).

- [ ] **Step 6: Lint**

Run: `bun run lint`
Expected: PASS — no `any`, no unused imports.

- [ ] **Step 7: Manual smoke (running app)**

With `bun run dev` and a logged-in teacher:
- Deny location → red inline block shows the `geoNoGeo` text; the button stays clickable; clicking again clears the message and retries.
- Far location → inline block shows the `geoFar` text.
- On-site → success toast + modal closes.
- Switch locale cookie to `ky` → messages appear in Kyrgyz.

- [ ] **Step 8: Commit**

```bash
git add src/i18n/ru.json src/i18n/ky.json \
  src/components/modals/check-in-modal/CheckInModal.tsx \
  src/components/modals/check-in-modal/CheckInModal.module.scss
git commit -m "feat: show inline geo warning on blocked check-in"
```

---

## Notes for the implementer

- **Secure context:** `navigator.geolocation` only returns coordinates on `https://` or `localhost`. On plain `http://`, every teacher gets `geo_no_geo` and is blocked — this is expected (see the spec's Decision 2). Test on `localhost` or an HTTPS deploy.
- **No orval regeneration needed:** the generated check-in client types errors as `unknown` and axios throws on non-2xx, so the new 403 bodies are handled by `parseGeoError` without touching `openapi.json` or `src/api/generated`.
- **Admin flags:** the 📍/◌ indicators in `WeekTable` are unchanged; going forward all persisted records are `geoStatus: "ok"` (blocked attempts are never saved). Historical rows keep their old flags.
