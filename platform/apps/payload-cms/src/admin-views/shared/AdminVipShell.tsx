'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { I18nextProvider } from 'react-i18next'
import { Toaster } from 'react-hot-toast'
import i18n from './i18n'
import { getAccessToken, removeAccessToken, setAccessToken } from './authStore'

const API_BASE_URL =
    (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_CUSTOM_API_URL) || ''

function EmbeddedLogin({ onDone }: { onDone: () => void }) {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)

    const submit = useCallback(
        async (e: React.FormEvent) => {
            e.preventDefault()
            setError('')
            setBusy(true)
            try {
                const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
                    method: 'POST',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password }),
                })
                const data = await res.json()
                if (!res.ok || !data?.success || !data?.accessToken) {
                    throw new Error(data?.message || 'Login failed')
                }
                setAccessToken(data.accessToken)
                onDone()
            } catch (err: any) {
                setError(err?.message || 'Login failed')
            } finally {
                setBusy(false)
            }
        },
        [email, password, onDone],
    )

    return (
        <div className="flex min-h-[50vh] items-center justify-center">
            <form onSubmit={submit} className="w-full max-w-sm rounded-lg border border-white/10 bg-zinc-900 p-6">
                <h2 className="mb-1 text-lg font-semibold text-white">Operations Login</h2>
                <p className="mb-4 text-xs text-white/50">
                    Sign in with your Custom API admin account to use the embedded operations views.
                </p>
                <label className="mb-3 block">
                    <span className="mb-1 block text-xs text-white/60">Email</span>
                    <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full rounded border border-white/10 bg-zinc-800 px-3 py-2 text-sm text-white"
                    />
                </label>
                <label className="mb-4 block">
                    <span className="mb-1 block text-xs text-white/60">Password</span>
                    <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded border border-white/10 bg-zinc-800 px-3 py-2 text-sm text-white"
                    />
                </label>
                {error && <p className="mb-3 text-xs text-red-400">{error}</p>}
                <div className="flex items-center gap-2">
                    <button
                        type="submit"
                        disabled={busy}
                        className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                    >
                        {busy ? 'Signing in…' : 'Sign in'}
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            removeAccessToken()
                            onDone()
                        }}
                        className="rounded border border-white/10 px-4 py-2 text-sm text-white/70"
                    >
                        Clear token
                    </button>
                </div>
                {!API_BASE_URL && (
                    <p className="mt-3 text-xs text-amber-400">
                        NEXT_PUBLIC_CUSTOM_API_URL is not set — login cannot reach the API.
                    </p>
                )}
            </form>
        </div>
    )
}

// Shell for admin-vip pages embedded as Payload custom views.
// Provides i18n + scoped Tailwind container + Custom API auth gate.
export function AdminVipShell({ children }: { children: React.ReactNode }) {
    const [authed, setAuthed] = useState<boolean | null>(null)

    useEffect(() => {
        setAuthed(Boolean(getAccessToken()))
    }, [])

    // Sync Payload admin language into the embedded i18n instance.
    useEffect(() => {
        const lang = document.documentElement.getAttribute('lang') || 'en'
        if (i18n.language !== lang && ['en', 'fa'].includes(lang)) {
            i18n.changeLanguage(lang)
        }
    }, [authed])

    if (authed === null) return null
    return (
        <I18nextProvider i18n={i18n}>
            <div id="admin-vip-embed" className="dark min-h-screen bg-zinc-950 text-white">
                <Toaster position="bottom-right" />
                {authed ? (
                    children
                ) : (
                    <EmbeddedLogin onDone={() => setAuthed(Boolean(getAccessToken()))} />
                )}
            </div>
        </I18nextProvider>
    )
}
