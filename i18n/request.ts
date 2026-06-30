import { getRequestConfig } from "next-intl/server"
import { cookies } from "next/headers"

export default getRequestConfig(async () => {
  const cookieStore = await cookies()
  const locale = cookieStore.get("NEXT_LOCALE")?.value ?? "ru"
  const validLocale = ["ru", "ky"].includes(locale) ? locale : "ru"

  return {
    locale: validLocale,
    timeZone: "Asia/Bishkek",
    messages: (await import(`../src/i18n/${validLocale}.json`)).default,
  }
})
