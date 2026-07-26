"use client"

import * as React from "react"
import { createContext, useContext, useState, useEffect } from "react"
import { useSession, signIn, signOut } from "next-auth/react"
import { toast } from "sonner"

export interface UserProfile {
  name: string
  email: string
  avatarUrl?: string
  initials: string
}

interface AuthContextType {
  user: UserProfile | null
  accessToken: string | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (provider?: "google" | "guest") => Promise<void>
  logout: () => Promise<void>
  switchAccount: () => Promise<void>
  updateDisplayName: (name: string) => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { data: session, status, update } = useSession()
  const [user, setUser] = useState<UserProfile | null>(null)
  const [accessToken, setAccessToken] = useState<string | null>(null)

  const isBypass = process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_DEVELOPMENT_AUTH_BYPASS === "true";

  useEffect(() => {
    if (isBypass) {
      setUser({
        name: "Royaldynamo User",
        email: "royaldynamo64@gmail.com",
        avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=RU",
        initials: "RU",
      })
      setAccessToken("mock_access_token")
      return
    }

    if (status === "authenticated" && session) {
      const isGuest = session.user?.email === "guest@local" || session.userId === "guest"
      const name = isGuest ? "Guest User" : (session.user?.name || "User")
      const initials = isGuest ? "G" : (name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2) || "U")

      setUser({
        name,
        email: isGuest ? "" : (session.user?.email || ""),
        avatarUrl: isGuest ? undefined : (session.user?.image || undefined),
        initials,
      })
      setAccessToken(session.accessToken || "mock_access_token")
    } else {
      setUser(null)
      setAccessToken(null)
    }
  }, [session, status, isBypass])

  const login = async (provider: "google" | "guest" = "google") => {
    try {
      if (provider === "guest") {
        await signIn("credentials", {
          email: "guest@local",
          name: "Guest User",
          callbackUrl: "/",
        })
      } else {
        await signIn("google", { callbackUrl: "/" })
      }
      toast.success("Redirecting...")
    } catch (err: any) {
      toast.error("Failed to sign in")
      console.error(err)
    }
  }

  const logout = async () => {
    try {
      await signOut({ callbackUrl: "/login" })
      toast.success("Signed out successfully")
    } catch (err: any) {
      toast.error("Error signing out")
      console.error(err)
    }
  }

  const switchAccount = async () => {
    try {
      // Sign out and re-trigger Google Sign In with prompt selection force-consent
      await signOut({ redirect: false })
      await signIn("google", { callbackUrl: "/", prompt: "select_account" })
    } catch (err: any) {
      toast.error("Failed to switch account")
      console.error(err)
    }
  }

  const updateDisplayName = async (name: string) => {
    try {
      // Call local backend profile update if needed, and update session client cache
      await update({
        ...session,
        user: {
          ...session?.user,
          name,
        },
      })
      
      if (user) {
        const initials = name
          .split(" ")
          .map((w) => w[0])
          .join("")
          .toUpperCase()
          .slice(0, 2) || "U"
        setUser({ ...user, name, initials })
      }
      toast.success("Display name updated successfully")
    } catch (err: any) {
      toast.error("Failed to update display name")
      console.error(err)
    }
  }

  const value: AuthContextType = {
    user,
    accessToken,
    isAuthenticated: isBypass ? true : status === "authenticated",
    isLoading: isBypass ? false : status === "loading",
    login,
    logout,
    switchAccount,
    updateDisplayName,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
