// Gemeinsame Server-Helfer: Service-Role-Client und Nutzer aus dem Login-Token (kein Endpoint wegen "_").
import { createClient } from '@supabase/supabase-js'

import { SUPABASE_ANON_KEY, SUPABASE_URL } from './_supabase.js'
export { SUPABASE_URL }

/** Service-Role-Client; wirft eine verständliche Meldung, wenn der Schlüssel fehlt. */
export function admin() {
  if (!SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const err = new Error('Auf dem Server fehlt SUPABASE_SERVICE_ROLE_KEY (Vercel → Environment Variables).')
    err.status = 503
    throw err
  }
  return createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
}

/** Nutzer zum Login-Token direkt über die Auth-API (wie /api/ai). */
async function userFromToken(token) {
  if (!token || !SUPABASE_URL || !SUPABASE_ANON_KEY) return null
  try {
    const r = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/auth/v1/user`, {
      headers: { apikey: SUPABASE_ANON_KEY, authorization: `Bearer ${token}` },
    })
    if (!r.ok) return null
    const user = await r.json()
    return user?.id ? user : null
  } catch {
    return null
  }
}

export function tokenFromReq(req) {
  const auth = req.headers.authorization || ''
  return auth.startsWith('Bearer ') ? auth.slice(7) : null
}

export async function userFromAuth(req) {
  return userFromToken(tokenFromReq(req))
}

export { userFromToken }
