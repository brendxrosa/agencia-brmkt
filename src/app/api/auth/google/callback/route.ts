import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { usuarioAdmin } from '@/lib/servidor'
import { guardarChave } from '@/lib/google'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const appUrl = process.env.NEXT_PUBLIC_APP_URL
  const voltar = (q: string) => NextResponse.redirect(`${appUrl}/dashboard/agenda?${q}`)
  const code = searchParams.get('code')
  const state = searchParams.get('state')
  if (!code) return voltar('erro=sem_codigo')
  if (!state || state !== cookies().get('google_state')?.value || !await usuarioAdmin()) return voltar('erro=nao_autorizado')

  try {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code, grant_type: 'authorization_code',
        client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: `${appUrl}/api/auth/google/callback`,
      }),
    })
    const tokens = await res.json()
    if (!tokens.access_token) return voltar('erro=google_recusou')
    if (await guardarChave(tokens)) return voltar('erro=nao_guardou')
    cookies().delete('google_state')
    return voltar('google=conectado')
  } catch {
    return voltar('erro=falhou')
  }
}
