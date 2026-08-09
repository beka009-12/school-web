"use client"

import { useState, type ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import { NextIntlClientProvider } from "next-intl"
import { Toaster } from "react-hot-toast"

interface AppProvidersProps {
  children: ReactNode
  messages: Record<string, unknown>
  locale: string
}

export function AppProviders({ children, messages, locale }: AppProvidersProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1 },
        },
      }),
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
        {process.env.NODE_ENV === "development" && (
          <ReactQueryDevtools initialIsOpen={false} />
        )}
      </QueryClientProvider>
    </NextIntlClientProvider>
  )
}
