# Strict geolocation check-in — Design

**Date:** 2026-07-22
**Status:** Approved
**Area:** Attendance check-in (geolocation)

## Problem

The current geo check on check-in is *soft*: attendance is always recorded, and
geolocation only tags suspicious records (`far` / `no_geo`) for the admin. A
teacher can deny location access, or be far from the school, and still check in.

We want a *hard* check: block check-in when the teacher is outside the school
radius (`far`) or when no location is available (`no_geo`), and show a clear
warning that they must be on school grounds to check in.

## Goals

- Block check-in for `far` and `no_geo`; only `ok` is allowed to create a record.
- Show the teacher an inline warning inside the check-in modal, with a retry
  button, distinguishing "outside radius" from "no location".
- Enforce on the server (source of truth); the client only reflects the result.
- Avoid false blocks for teachers who are physically inside the building but have
  a poor GPS signal, by using the `accuracy` value as a buffer.

## Non-goals

- Check-out is **not** geo-gated (no geolocation there today; leaving as-is).
- No changes to admin week aggregation UI. The 📍/◌ flags remain for historical
  records; going forward, successful records are always `ok` (blocked attempts
  are not persisted).
- No new geo config beyond the existing `SCHOOL_LAT` / `SCHOOL_LNG` /
  `SCHOOL_RADIUS_M` env variables.

## Decisions

1. **Fail-open on missing config.** If `getSchoolGeo()` returns `null` (school
   coordinates not configured / invalid in env), check-in proceeds without geo
   and logs a warning. A config mistake must not lock out the entire school.
2. **HTTPS is required.** `navigator.geolocation` only works in a secure context
   (`https://` or `localhost`). On plain `http://` the browser returns no
   coordinates → every teacher is blocked with `no_geo`. Vercel serves HTTPS, so
   production is fine; this is a deployment caveat, not code.
3. **Accuracy buffer.** A position is `ok` when `distanceM - accuracy <= radiusM`
   (with `accuracy` defaulting to `0` when absent). This tolerates indoor GPS
   drift while still blocking clearly-far teachers.

## Design

### Server — source of truth

**`src/lib/geo.ts`** — replace the dead, contradictory `checkGeoStatus` with a
single reusable evaluator:

```ts
export interface GeoReading extends GeoPoint {
  accuracy?: number | null;
}

export interface GeoEvaluation {
  status: GeoStatus;          // "ok" | "far" | "no_geo"
  distanceM: number | null;   // null when no user coordinates
}

/** Оценка положения пользователя относительно школы с учётом погрешности GPS */
export function evaluateGeo(
  userGeo: GeoReading | null,
  school: SchoolGeo,
): GeoEvaluation;
```

Logic:
- `userGeo == null` (no lat/lng) → `{ status: "no_geo", distanceM: null }`.
- otherwise compute `distanceM = distanceMeters(userGeo, school)`; the effective
  distance is `distanceM - (accuracy ?? 0)`; `status = effective <= radiusM ? "ok" : "far"`.

`distanceMeters` and `getSchoolGeo` are unchanged.

**`app/api/attendance/check-in/route.ts`** — enforce the result. Order of checks
stays: auth → working day → parse body → geo → already-checked-in → create.

| Situation | Response |
|---|---|
| `getSchoolGeo()` is `null` | proceed without geo, `console.warn`, create record (fail-open) |
| `evaluateGeo` → `no_geo` | `403 { error: "geo_no_geo" }`, no record created |
| `evaluateGeo` → `far` | `403 { error: "geo_far" }`, no record created |
| `evaluateGeo` → `ok` | create record with `geoLat/geoLng/geoAccuracyM/geoDistanceM/geoStatus="ok"` |

The geo evaluation runs right after parsing the request body. A `far`/`no_geo`
result returns immediately, so the request never reaches the `already-checked-in`
lookup or the `create`. The existing "already checked in" 409 is preserved for
teachers who pass the geo check but already have a record for today.

Error body shape is the machine-readable `error` string (`"geo_far"` /
`"geo_no_geo"`); the client maps it to a localized message. No exact distance is
returned (per UX decision).

### Client — `src/components/modals/check-in-modal/CheckInModal.tsx`

- `getPosition()` unchanged: returns `{ lat, lng, accuracy }` or `null`.
- Add local state `geoError: "geo_far" | "geo_no_geo" | null`.
- `handleCheckIn`: clear `geoError`, get position, call `mutateAsync`.
  - Success → toast + close (unchanged).
  - Failure → read `error.response.data.error` from the Axios error:
    - `"geo_far"` → `setGeoError("geo_far")`.
    - `"geo_no_geo"` → `setGeoError("geo_no_geo")`.
    - anything else → existing generic `toast.error`.
- Render an **inline** message block above/below the button when `geoError` is
  set (styled as a warning via a new SCSS class), using the localized text. The
  button stays enabled and acts as "retry"; pressing it clears `geoError` and
  tries again.

Reading the Axios error: `customInstance` uses `axios`, which throws an
`AxiosError` on non-2xx with `error.response.data`. Parse defensively (the error
may not have a `response`), without using `any` (narrow via `axios.isAxiosError`
or a typed guard on `unknown`).

### i18n

Add keys under `modals.checkIn` in both `src/i18n/ru.json` and
`src/i18n/ky.json`:

- `geoFarTitle` / `geoFar` — "Вы вне территории школы. Отметиться можно только
  находясь на территории школы." (+ Kyrgyz).
- `geoNoGeoTitle` / `geoNoGeo` — "Не удалось определить местоположение. Разрешите
  доступ к геолокации и попробуйте снова." (+ Kyrgyz).

(Final exact wording finalized during implementation; two messages, one per
block reason.)

## Testing

The project has no test runner, but `bun` is the package manager (`bun.lock`), so
use the built-in `bun test` — no new dependencies.

Unit tests for the pure `evaluateGeo` (`src/lib/geo.test.ts`):
- inside radius → `ok`.
- outside radius, no accuracy → `far`.
- outside radius but within accuracy buffer → `ok`.
- clearly outside even with buffer → `far`.
- `null` user geo → `no_geo` with `distanceM: null`.

Manual verification:
- `bun run lint` and `tsc --noEmit` (or `bun run build`) pass — no `any`, strict types.
- Manual smoke: check-in from far coordinates is blocked with the far message;
  denying location shows the no-geo message; on-site check-in succeeds.

## Consequences

- Stored `geoStatus` on new records is effectively always `ok`; admin `far`/`no_geo`
  indicators represent historical data only.
- Teachers on non-HTTPS deployments are fully blocked (see Decision 2).
- If env coordinates are removed/invalid, enforcement silently disables
  (fail-open) — intentional, logged via `console.warn`.
