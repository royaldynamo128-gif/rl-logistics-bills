"use client"

export interface UserProfile {
  name: string
  email: string
  avatarUrl?: string
  initials: string
}

export interface AuthSession {
  user: UserProfile | null
  accessToken: string | null
  expiresAt: number | null // Timestamp in ms
}

const SESSION_KEY = "rl_auth_session"

export class AuthService {
  /**
   * Retrieves the current session from persistent storage.
   */
  static getSession(): AuthSession | null {
    if (typeof window === "undefined") return null
    try {
      const data = localStorage.getItem(SESSION_KEY)
      if (!data) return null
      const session = JSON.parse(data) as AuthSession
      
      // Check if session has expired
      if (session.expiresAt && Date.now() > session.expiresAt) {
        this.clearSession()
        return null
      }
      return session
    } catch (e) {
      console.error("[AuthService] Failed to load session", e)
      return null
    }
  }

  /**
   * Saves the session to persistent storage.
   */
  static saveSession(session: AuthSession): void {
    if (typeof window === "undefined") return
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    } catch (e) {
      console.error("[AuthService] Failed to save session", e)
    }
  }

  /**
   * Clears the current session.
   */
  static clearSession(): void {
    if (typeof window === "undefined") return
    try {
      localStorage.removeItem(SESSION_KEY)
    } catch (e) {
      console.error("[AuthService] Failed to clear session", e)
    }
  }

  /**
   * Simulates a Google OAuth Sign-In flow.
   * Resolves after a short loading delay to match native user experience.
   */
  static async loginWithGoogle(): Promise<AuthSession> {
    return new Promise((resolve) => {
      setTimeout(() => {
        const initials = "RD"
        const session: AuthSession = {
          user: {
            name: "Royaldynamo User",
            email: "royaldynamo128@gmail.com",
            initials,
          },
          accessToken: "mock_google_oauth_token_" + Math.random().toString(36).substr(2, 9),
          expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days session validity
        }
        this.saveSession(session)
        resolve(session)
      }, 1000) // 1 second simulated network authentication round-trip
    })
  }

  /**
   * Refreshes the existing session token (placeholder for real refresh token flow).
   */
  static async refreshToken(): Promise<AuthSession | null> {
    const current = this.getSession()
    if (!current || !current.accessToken) return null

    return new Promise((resolve) => {
      setTimeout(() => {
        const updatedSession: AuthSession = {
          ...current,
          accessToken: "mock_refreshed_token_" + Math.random().toString(36).substr(2, 9),
          expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
        }
        this.saveSession(updatedSession)
        resolve(updatedSession)
      }, 500)
    })
  }
}
