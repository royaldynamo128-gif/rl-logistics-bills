"use client"

import * as React from "react"
import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/providers/auth-provider"
import { LoginView } from "@/components/auth/login-view"
import { Loader2 } from "lucide-react"

export default function LoginPage() {
  const { isAuthenticated, isLoading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace("/")
    }
  }, [isAuthenticated, isLoading, router])

  if (isLoading || isAuthenticated) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center font-sans select-none">
        <Loader2 className="h-8 w-8 animate-spin text-red-500" />
        <span className="text-[11px] text-zinc-500 font-mono mt-4 tracking-widest uppercase">
          Verifying Session...
        </span>
      </div>
    )
  }

  return <LoginView />
}
