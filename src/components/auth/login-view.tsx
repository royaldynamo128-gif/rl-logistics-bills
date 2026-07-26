"use client"

import * as React from "react"
import { useAuth } from "@/components/providers/auth-provider"
import { Loader2 } from "lucide-react"

export function LoginView() {
  const { login, isLoading } = useAuth()

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center relative overflow-hidden font-sans select-none">
      {/* Decorative premium ambient glow background */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-red-600/10 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/3 w-[300px] h-[300px] bg-zinc-800/20 blur-[100px] rounded-full pointer-events-none" />

      {/* Main card */}
      <div className="w-full max-w-sm px-8 py-10 bg-zinc-900/40 border border-zinc-900 backdrop-blur-xl rounded-2xl shadow-2xl flex flex-col items-center text-center relative z-10 animate-in fade-in slide-in-from-bottom-4 duration-300">
        
        {/* App Logo */}
        <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-red-600 to-red-800 flex items-center justify-center text-white font-extrabold text-3xl shadow-xl shadow-red-950/20 mb-6">
          R
        </div>

        {/* Brand */}
        <h1 className="text-xl font-extrabold tracking-wider uppercase text-zinc-100 leading-none">
          R. L. LOGISTICS
        </h1>
        <span className="text-[10px] text-zinc-500 font-mono tracking-widest uppercase mt-2.5 mb-10">
          Transport Billing System
        </span>

        {/* Google Sign In Button */}
        <button
          onClick={() => login("google")}
          disabled={isLoading}
          id="google-signin-btn"
          className="w-full flex items-center justify-center gap-3 bg-zinc-100 hover:bg-white text-zinc-900 font-bold py-3 px-4 rounded-xl text-sm transition-all duration-200 cursor-pointer shadow-lg active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed group"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin text-zinc-900" />
          ) : (
            <svg
              className="h-4.5 w-4.5"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                fill="#EA4335"
              />
            </svg>
          )}
          {isLoading ? "Signing in..." : "Continue with Google"}
        </button>
        
        {/* Continue as Guest */}
        <button
          onClick={() => login("guest")}
          disabled={isLoading}
          id="guest-signin-btn"
          className="w-full mt-3.5 flex items-center justify-center gap-3 bg-zinc-800 hover:bg-zinc-750 text-zinc-200 font-bold py-3 px-4 rounded-xl text-sm transition-all duration-200 cursor-pointer shadow-lg active:scale-[0.98] border border-zinc-700/50 disabled:opacity-70 disabled:cursor-not-allowed group"
        >
          Continue as Guest
        </button>

      </div>

      {/* Footer metadata */}
      <div className="absolute bottom-6 left-0 right-0 text-center z-10">
        <span className="text-[10px] text-zinc-600 font-mono tracking-wider uppercase">
          Daily Transport Billing Dashboard
        </span>
      </div>
    </div>
  )
}
