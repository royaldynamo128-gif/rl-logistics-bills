"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider } from "next-themes"
import { QueryProvider } from "@/components/providers/QueryProvider"
import { AuthProvider } from "@/components/providers/auth-provider"
import { Toaster } from "sonner"

import { SessionProvider } from "next-auth/react"

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <QueryProvider>
        <AuthProvider>
          {children}
          <Toaster closeButton richColors position="bottom-right" />
        </AuthProvider>
      </QueryProvider>
    </SessionProvider>
  )
}
