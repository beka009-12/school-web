import type { Metadata } from "next";
import "./globals.scss";
import LayoutClient from "./layout.c";
import { getLocale, getMessages } from "next-intl/server";

export const metadata: Metadata = {
  title: "Мектеп",
  description: "Учёт прихода учителей",
  manifest: "/manifest.json",
};

export const viewport = {
  themeColor: "#F7F6F2",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale}>
      <body cz-shortcut-listen="true">
        <LayoutClient messages={messages} locale={locale}>
          {children}
        </LayoutClient>
      </body>
    </html>
  );
}
