"use client"

import * as React from "react"
import { createContext, useContext, useState, useEffect } from "react"
import { AuthService, UserProfile, AuthSession } from "@/lib/auth-service"
import { toast } from "sonner"

interface AuthContextType {
  user: UserProfile | null
  accessToken: string | null
  isAuthenticated: boolean
  isLoading: boolean
  login: () => Promise<void>
  logout: () => Promise<void>
  switchAccount: () => Promise<void>
  updateDisplayName: (name: string) => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)

  // Initialize session on mount
  useEffect(() => {
    const initSession = async () => {
      try {
        const session = AuthService.getSession()
        if (session) {
          setUser(session.user)
          setAccessToken(session.accessToken)
          
          // Optionally trigger background refresh
          const refreshed = await AuthService.refreshToken()
          if (refreshed) {
            setUser(refreshed.user)
            setAccessToken(refreshed.accessToken)
          }
        }
      } catch (err) {
        console.error("[AuthProvider] Hydration check failed", err)
      } finally {
        setIsLoading(false)
      }
    }
    initSession()
  }, [])

  const login = async () => {
    setIsLoading(true)
    try {
      const session = await AuthService.loginWithGoogle()
      setUser(session.user)
      setAccessToken(session.accessToken)
      toast.success("Successfully signed in with Google")
    } catch (err) {
      toast.error("Failed to sign in with Google")
      console.error(err)
    } finally {
      setIsLoading(false)
    }
  }

  const logout = async () => {
    setIsLoading(true)
    try {
      AuthService.clearSession()
      setUser(null)
      setAccessToken(null)
      toast.success("Signed out successfully")
    } catch (err) {
      toast.error("Error signing out")
      console.error(err)
    } finally {
      setIsLoading(false)
    }
  }

  const switchAccount = async () => {
    setIsLoading(true)
    try {
      AuthService.clearSession()
      setUser(null)
      setAccessToken(null)
      // Prompt for login again
      const session = await AuthService.loginWithGoogle()
      setUser(session.user)
      setAccessToken(session.accessToken)
      toast.success("Switched account successfully")
    } catch (err) {
      toast.error("Failed to switch account")
      console.error(err)
    } finally {
      setIsLoading(false)
    }
  }

  const updateDisplayName = (name: string) => {
    if (!user) return
    const updatedUser = { ...user, name, initials: name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2) || "U" }
    setUser(updatedUser)
    
    // Save updated name to local session persistence
    const currentSession = AuthService.getSession()
    if (currentSession) {
      const updatedSession: AuthSession = {
        ...currentSession,
        user: updatedUser
      }
      AuthService.saveSession(updatedSession)
    }
  }

  const value: AuthContextType = {
    user,
    accessToken,
    isAuthenticated: !!accessToken,
    isLoading,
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
