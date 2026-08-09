import type { Metadata } from "next"
import { getLocale, getMessages } from "next-intl/server"
import { AppProviders } from "./app-providers"
import "./globals.scss"

export const metadata: Metadata = {
  title: "Мектеп",
  description: "Учёт прихода учителей",
  manifest: "/manifest.json",
}

export const viewport = {
  themeColor: "#F7F6F2",
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale()
  const messages = await getMessages()

  return (
    <html lang={locale}>
      <body cz-shortcut-listen="true">
        <AppProviders messages={messages} locale={locale}>
          {children}
        </AppProviders>
      </body>
    </html>
  )
}
