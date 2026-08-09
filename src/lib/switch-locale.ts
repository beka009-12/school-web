"use client";

export function switchLocaleCookie(locale: string): void {
  document.cookie = `NEXT_LOCALE=${locale};path=/;max-age=31536000`;
  window.location.reload();
}
