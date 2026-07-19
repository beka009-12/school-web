"use client"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import { NextIntlClientProvider } from "next-intl"
import { Toaster } from "react-hot-toast"
import { FC, ReactNode, useState } from "react"

interface ILay {
  children: ReactNode
  messages: Record<string, unknown>
  locale: string
}

const LayoutClient: FC<ILay> = ({ children, messages, locale }) => {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1 },
        },
      })
  )

  return (
    <NextIntlClientProvider messages={messages} locale={locale}>
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              background: "#16180F",
              color: "#F7F6F2",
              fontFamily: "var(--font-sans)",
              fontWeight: 600,
              fontSize: "13.5px",
              padding: "8px 14px",
              borderRadius: "99px",
              boxShadow: "0 10px 30px rgba(22, 24, 15, 0.35)",
            },
            success: {
              iconTheme: { primary: "#0DBE63", secondary: "#16180F" },
            },
            error: {
              iconTheme: { primary: "#E8A13A", secondary: "#16180F" },
            },
          }}
        />
        <ReactQueryDevtools initialIsOpen={false} />
      </QueryClientProvider>
    </NextIntlClientProvider>
  )
}

export default LayoutClient
