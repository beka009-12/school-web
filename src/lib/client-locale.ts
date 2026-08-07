export function applyLocale(code: string): void {
  document.cookie = `NEXT_LOCALE=${code};path=/;max-age=31536000`
  window.location.reload()
}
