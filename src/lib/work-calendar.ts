import { format } from "date-fns-tz";
import { SCHOOL_TZ } from "./date-helpers";

// Госпраздники КР (нерабочие дни).
// Орозо айт и Курман айт назначаются указом каждый год — обновлять вместе с новым годом.
export const HOLIDAYS: Record<string, string> = {
  "2026-01-01": "Новый год",
  "2026-02-23": "День защитника Отечества",
  "2026-03-08": "Международный женский день",
  "2026-03-21": "Нооруз",
  "2026-04-07": "День апрельской революции",
  "2026-05-01": "День труда",
  "2026-05-05": "День Конституции",
  "2026-05-09": "День Победы",
  "2026-08-31": "День независимости",
};

export interface DayInfo {
  isWorkingDay: boolean;
  holidayName: string | null;
}

export function getDayInfo(dateStr: string): DayInfo {
  const holidayName = HOLIDAYS[dateStr] ?? null;
  const weekday = new Date(`${dateStr}T00:00:00.000Z`).getUTCDay(); // 0 = Вс, 6 = Сб
  const isWeekend = weekday === 0 || weekday === 6;
  return { isWorkingDay: !isWeekend && !holidayName, holidayName };
}

export function getTodayInfo(): DayInfo {
  if (
    process.env.NODE_ENV !== "production" &&
    process.env.E2E_FORCE_WORKING_DAY === "1"
  ) {
    return { isWorkingDay: true, holidayName: null }
  }

  return getDayInfo(format(new Date(), "yyyy-MM-dd", { timeZone: SCHOOL_TZ }));
}
