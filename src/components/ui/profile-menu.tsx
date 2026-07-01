"use client"

import * as React from "react"
import { useState, useRef, useEffect } from "react"
import { User, ChevronDown, LogOut, RefreshCw, Pencil, UserCircle } from "lucide-react"

interface UserProfile {
  displayName: string
  email: string
  avatarUrl?: string
  initials: string
}

interface ProfileMenuProps {
  profile?: UserProfile
  onLogout?: () => void
  onSwitchAccount?: () => void
  onChangeDisplayName?: (newName: string) => void
}

export function ProfileMenu({
  profile,
  onLogout,
  onSwitchAccount,
  onChangeDisplayName,
}: ProfileMenuProps) {
  const [open, setOpen] = useState(false)
  const [renamingMode, setRenamingMode] = useState(false)
  const [newDisplayName, setNewDisplayName] = useState(profile?.displayName || "")
  const menuRef = useRef<HTMLDivElement>(null)
  const renameInputRef = useRef<HTMLInputElement>(null)

  // Derive default profile if none provided
  const user: UserProfile = profile || {
    displayName: "User",
    email: "",
    initials: "U",
  }

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false)
        setRenamingMode(false)
      }
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  // Focus rename input when it appears
  useEffect(() => {
    if (renamingMode && renameInputRef.current) {
      renameInputRef.current.focus()
      renameInputRef.current.select()
    }
  }, [renamingMode])

  const handleRenameSubmit = () => {
    const trimmed = newDisplayName.trim()
    if (trimmed && trimmed !== user.displayName) {
      onChangeDisplayName?.(trimmed)
    }
    setRenamingMode(false)
    setOpen(false)
  }

  return (
    <div ref={menuRef} className="relative" id="profile-menu-container">
      {/* Avatar Button */}
      <button
        id="profile-menu-trigger"
        onClick={() => {
          setOpen((v) => !v)
          setRenamingMode(false)
        }}
        aria-haspopup="true"
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-full border border-zinc-800 hover:border-zinc-600 bg-zinc-900 hover:bg-zinc-800 transition-all duration-150 p-0.5 pr-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 group select-none cursor-pointer"
        title={user.displayName}
      >
        {/* Avatar circle */}
        {user.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt={user.displayName}
            className="h-7 w-7 rounded-full object-cover"
          />
        ) : (
          <div className="h-7 w-7 rounded-full bg-gradient-to-br from-red-600 to-red-800 flex items-center justify-center text-white font-extrabold text-[11px] select-none">
            {user.initials}
          </div>
        )}
        <ChevronDown
          className={`h-3 w-3 text-zinc-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {/* Dropdown */}
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-56 bg-zinc-900 border border-zinc-800 rounded-lg shadow-2xl shadow-black/60 z-50 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150"
        >
          {/* Profile identity header */}
          <div className="px-4 py-3 border-b border-zinc-800/60">
            <div className="flex items-center gap-3">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.displayName}
                  className="h-9 w-9 rounded-full object-cover flex-shrink-0"
                />
              ) : (
                <div className="h-9 w-9 rounded-full bg-gradient-to-br from-red-600 to-red-800 flex items-center justify-center text-white font-extrabold text-sm flex-shrink-0 select-none">
                  {user.initials}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="font-bold text-xs text-zinc-100 truncate">{user.displayName}</div>
                {user.email && (
                  <div className="text-[10px] text-zinc-500 font-mono truncate">{user.email}</div>
                )}
              </div>
            </div>
          </div>

          {/* Menu Items */}
          <div className="py-1">
            {/* My Profile */}
            <button
              role="menuitem"
              id="profile-menu-my-profile"
              onClick={() => {
                setOpen(false)
              }}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 transition-colors text-left cursor-pointer select-none group"
            >
              <UserCircle className="h-3.5 w-3.5 text-zinc-500 group-hover:text-zinc-300 transition-colors flex-shrink-0" />
              My Profile
            </button>

            {/* Change Display Name */}
            <button
              role="menuitem"
              id="profile-menu-change-name"
              onClick={() => setRenamingMode(true)}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 transition-colors text-left cursor-pointer select-none group"
            >
              <Pencil className="h-3.5 w-3.5 text-zinc-500 group-hover:text-zinc-300 transition-colors flex-shrink-0" />
              Change Display Name
            </button>

            {/* Rename inline input */}
            {renamingMode && (
              <div className="px-4 pb-2 pt-1">
                <input
                  ref={renameInputRef}
                  type="text"
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleRenameSubmit()
                    if (e.key === "Escape") {
                      setRenamingMode(false)
                      setNewDisplayName(user.displayName)
                    }
                  }}
                  placeholder="Enter new name…"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-red-500 transition-colors font-sans"
                />
                <div className="flex gap-2 mt-1.5">
                  <button
                    onClick={handleRenameSubmit}
                    className="flex-1 bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold py-1 rounded transition-colors cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => {
                      setRenamingMode(false)
                      setNewDisplayName(user.displayName)
                    }}
                    className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[10px] font-bold py-1 rounded transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="my-1 border-t border-zinc-800/60" />

            {/* Switch Google Account */}
            <button
              role="menuitem"
              id="profile-menu-switch-account"
              onClick={() => {
                setOpen(false)
                onSwitchAccount?.()
              }}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 transition-colors text-left cursor-pointer select-none group"
            >
              <RefreshCw className="h-3.5 w-3.5 text-zinc-500 group-hover:text-zinc-300 transition-colors flex-shrink-0" />
              Switch Google Account
            </button>

            {/* Logout */}
            <button
              role="menuitem"
              id="profile-menu-logout"
              onClick={() => {
                setOpen(false)
                onLogout?.()
              }}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-xs text-red-400 hover:bg-red-950/30 hover:text-red-300 transition-colors text-left cursor-pointer select-none group"
            >
              <LogOut className="h-3.5 w-3.5 flex-shrink-0" />
              Logout
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
