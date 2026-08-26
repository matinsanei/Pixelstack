import { cookies } from 'next/headers'
import { cache } from 'react'
import { unstable_noStore as noStore } from 'next/cache'
import { logger } from '@/lib/logger'

function isJwtExpiredServer(token: string, skewSeconds = 30): boolean {
  try {
    const payload = token.split('.')[1]
    if (!payload) return true
    const b64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
    const json = Buffer.from(padded, 'base64').toString('utf8')
    const data = JSON.parse(json) as { exp?: number }
    if (!data.exp) return true
    return data.exp <= Math.floor(Date.now() / 1000) + skewSeconds
  } catch {
    return true
  }
}

export interface OptimizedSession {
  user?: {
    id: string
    email: string
    name: string
    settings?: {
      language?: string
      theme?: string
    }
  }
}

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000'
const TIMEOUT = 7000
const MAX_RETRIES = 2

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

async function fetchWithTimeout(url: string, options: RequestInit) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT)

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal
    })
  } finally {
    clearTimeout(timer)
  }
}

async function fetchWithRetry(url: string, options: RequestInit) {
  let attempt = 0

  while (true) {
    attempt++

    try {
      const res = await fetchWithTimeout(url, options)

      if (!res.ok && [429, 502, 503, 504].includes(res.status) && attempt <= MAX_RETRIES) {
        await sleep(200 * attempt)
        continue
      }

      return res
    } catch (err) {
      if (attempt > MAX_RETRIES) throw err
      await sleep(200 * attempt)
    }
  }
}

function generateRequestId() {
  return crypto.randomUUID()
}

export const getCachedSession = cache(async (): Promise<OptimizedSession | null> => {

  noStore()

  const requestId = generateRequestId()

  try {

    const cookieStore = await cookies()
    const sessionToken = cookieStore.get('session-token')?.value

    if (!sessionToken) {
      return null
    }

    if (isJwtExpiredServer(sessionToken)) {
      logger.warn('session.expired_locally', { requestId })
      return null
    }

    const response = await fetchWithRetry(
      `${API_BASE_URL}/api/auth/session`,
      {
        headers: {
          Cookie: `session-token=${sessionToken}`,
          'x-request-id': requestId
        },
        next: {
          revalidate: 60,
          tags: ['session']
        }
      }
    )

    if (!response.ok) {
      logger.warn('session.fetch.failed', {
        requestId,
        status: response.status
      })
      return null
    }

    const data = await response.json().catch(() => null)

    if (!data?.user) {
      return null
    }

    return data

  } catch (error) {

    logger.error('session.fetch.error', {
      requestId,
      error
    })

    return null
  }
})

export async function getSessionPreferences() {

  try {

    const session = await getCachedSession()

    const language = session?.user?.settings?.language || 'fa'
    const theme = session?.user?.settings?.theme || 'light'

    return {
      language,
      theme,
      direction: language === 'en' ? 'ltr' : 'rtl',
      isAuthenticated: !!session?.user
    }

  } catch {

    return {
      language: 'fa',
      theme: 'light',
      direction: 'rtl' as const,
      isAuthenticated: false
    }
  }
}

export async function getOptimizedSession(): Promise<OptimizedSession | null> {
  return getCachedSession()
}

export async function revalidateSession() {
  'use server'

  const { revalidateTag } = await import('next/cache')

  revalidateTag('session', 'max')
}
