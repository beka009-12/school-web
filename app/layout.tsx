import type { Metadata } from "next"
import "./globals.scss"
import LayoutClient from "./layout.c"

export const metadata: Metadata = {
  title: "Мектеп",
  description: "Учёт прихода учителей",
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>
        <LayoutClient>{children}</LayoutClient>
      </body>
    </html>
  )
}
