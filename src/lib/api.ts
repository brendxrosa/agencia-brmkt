'use client'
// fetch para as rotas /api da plataforma levando o login (token) junto.
import { createClient } from '@/lib/supabase/client'

export async function apiFetch(url: string, init: RequestInit = {}) {
  const { data: { session } } = await createClient().auth.getSession()
  const headers = new Headers(init.headers)
  if (session?.access_token) headers.set('Authorization', `Bearer ${session.access_token}`)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  return fetch(url, { ...init, headers })
}
