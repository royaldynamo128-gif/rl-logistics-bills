"use client"

import * as React from "react"
import { createContext, useContext, useSyncExternalStore } from "react"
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

const DISPLAY_NAME_KEY = "rl_display_name"
const DISPLAY_NAME_EVENT = "rl-display-name-change"

function subscribeDisplayName(callback: () => void) {
  window.addEventListener("storage", callback)
  window.addEventListener(DISPLAY_NAME_EVENT, callback)
  return () => {
    window.removeEventListener("storage", callback)
    window.removeEventListener(DISPLAY_NAME_EVENT, callback)
  }
}

function getDisplayNameSnapshot(): string {
  try {
    return window.localStorage.getItem(DISPLAY_NAME_KEY) || "Owner"
  } catch {
    return "Owner"
  }
}

function computeInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "RL"
  )
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const displayName = useSyncExternalStore(
    subscribeDisplayName,
    getDisplayNameSnapshot,
    () => "Owner"
  )

  const user: UserProfile = {
    name: displayName,
    email: "local@rl-logistics.com",
    initials: displayName === "Owner" ? "RL" : computeInitials(displayName),
  }

  const login = async () => {}
  const logout = async () => {}
  const switchAccount = async () => {}
  const updateDisplayName = async (name: string) => {
    const trimmed = name.trim() || "Owner"
    try {
      window.localStorage.setItem(DISPLAY_NAME_KEY, trimmed)
      window.dispatchEvent(new Event(DISPLAY_NAME_EVENT))
    } catch (err) {
      console.warn("Failed to persist display name:", err)
    }
    toast.success("Display name updated")
  }

  const value: AuthContextType = {
    user,
    accessToken: "local_access_token",
    isAuthenticated: true,
    isLoading: false,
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
