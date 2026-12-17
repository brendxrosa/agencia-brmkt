// Abre o login do Facebook pra Brenda autorizar a plataforma a publicar nas páginas/Instagrams que ela gerencia.
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { motivoNegado, usuarioDaEquipe } from '@/lib/servidor'
import { ESCOPOS_META } from '@/lib/meta'

// POST (com login no cabeçalho) devolve o endereço do Facebook; a página então vai pra lá.
export async function POST(request: Request) {
  if (!await usuarioDaEquipe(request)) return NextResponse.json({ error: 'Não autorizado', motivo: motivoNegado }, { status: 401 })
  if (!process.env.META_APP_ID) return NextResponse.json({ error: 'App da Meta ainda não configurado (META_APP_ID).' }, { status: 500 })
  const state = crypto.randomUUID()
  cookies().set('meta_state', state, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600, path: '/' })
  const url = new URL('https://www.facebook.com/v23.0/dialog/oauth')
  url.searchParams.set('client_id', process.env.META_APP_ID)
  url.searchParams.set('redirect_uri', new URL('/api/meta/callback', request.url).toString())
  url.searchParams.set('state', state)
  url.searchParams.set('scope', ESCOPOS_META)
  return NextResponse.json({ url: url.toString() })
}
