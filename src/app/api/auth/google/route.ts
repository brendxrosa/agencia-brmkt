import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { usuarioAdmin } from '@/lib/servidor'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  if (!await usuarioAdmin()) return NextResponse.redirect(new URL('/auth/login', request.url))
  // O código volta do Google junto com este segredo: garante que foi a Brenda que pediu a conexão.
  const state = crypto.randomUUID()
  cookies().set('google_state', state, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 600, path: '/' })
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/google/callback`,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/calendar.events',
    access_type: 'offline',
    prompt: 'consent',
    state,
  })
  return NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`)
}
