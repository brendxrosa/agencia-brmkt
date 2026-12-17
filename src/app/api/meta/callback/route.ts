// Volta do login do Facebook: troca o código por tokens e salva as páginas/Instagrams.
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { supabaseAdmin, usuarioDaEquipe } from '@/lib/servidor'
import { GRAPH } from '@/lib/meta'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const voltar = (msg: string) => NextResponse.redirect(new URL(`/dashboard/conexoes?msg=${encodeURIComponent(msg)}`, request.url))
  if (!await usuarioDaEquipe()) return NextResponse.redirect(new URL('/auth/login', request.url))
  if (url.searchParams.get('error')) return voltar('Conexão cancelada.')
  if (!url.searchParams.get('state') || url.searchParams.get('state') !== cookies().get('meta_state')?.value) return voltar('Sessão expirada, tente de novo.')

  const p = new URLSearchParams({
    client_id: process.env.META_APP_ID!, client_secret: process.env.META_APP_SECRET!,
    redirect_uri: new URL('/api/meta/callback', request.url).toString(), code: url.searchParams.get('code') || '',
  })
  const curto = await (await fetch(`${GRAPH}/oauth/access_token?${p}`)).json()
  if (!curto.access_token) return voltar('A Meta recusou a conexão: ' + (curto.error?.message || 'erro'))

  // Token de longa duração: os tokens de página gerados a partir dele não expiram
  const longo = await (await fetch(`${GRAPH}/oauth/access_token?${new URLSearchParams({
    grant_type: 'fb_exchange_token', client_id: process.env.META_APP_ID!, client_secret: process.env.META_APP_SECRET!, fb_exchange_token: curto.access_token,
  })}`)).json()
  const tokenUsuario = longo.access_token || curto.access_token

  const paginas = await (await fetch(`${GRAPH}/me/accounts?${new URLSearchParams({
    fields: 'id,name,access_token,instagram_business_account{id,username}', limit: '100', access_token: tokenUsuario,
  })}`)).json()
  if (!paginas.data) return voltar('Não consegui ler as páginas: ' + (paginas.error?.message || 'erro'))

  const db = supabaseAdmin()
  let n = 0
  for (const pg of paginas.data) {
    await db.from('contas_sociais').upsert({
      fb_page_id: pg.id, fb_page_nome: pg.name, page_access_token: pg.access_token,
      ig_user_id: pg.instagram_business_account?.id || null, ig_username: pg.instagram_business_account?.username || null,
      atualizado_em: new Date().toISOString(),
    }, { onConflict: 'fb_page_id' })
    n++
  }
  return voltar(`${n} página(s) conectada(s). Agora ligue cada Instagram à cliente certa.`)
}
