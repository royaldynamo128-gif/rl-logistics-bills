"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider } from "next-themes"
import { QueryProvider } from "@/components/providers/QueryProvider"
import { Toaster } from "sonner"

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryProvider>
      {children}
      <Toaster closeButton richColors position="bottom-right" />
    </QueryProvider>
  )
}
