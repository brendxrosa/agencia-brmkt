// Chave da Google Agenda. Só servidor. Fica em integracao_google (tabela fechada), nunca em profiles.
import { supabaseAdmin } from '@/lib/servidor'

type Chave = { access_token: string | null; refresh_token: string | null; expira_em: string | null }

async function lerChave(): Promise<Chave | null> {
  const { data } = await supabaseAdmin().from('integracao_google').select('access_token, refresh_token, expira_em').maybeSingle()
  return data?.access_token ? data : null
}

export async function guardarChave(t: { access_token: string; refresh_token?: string; expires_in?: number }) {
  const { error } = await supabaseAdmin().from('integracao_google').upsert({
    id: true,
    access_token: t.access_token,
    ...(t.refresh_token ? { refresh_token: t.refresh_token } : {}),
    expira_em: t.expires_in ? new Date(Date.now() + t.expires_in * 1000).toISOString() : null,
    atualizado_em: new Date().toISOString(),
  })
  return error
}

// Conectado de verdade = a chave ainda funciona (se o Google não renovar, precisa conectar de novo).
export async function googleConectado() { return !!await chaveValida() }

// Devolve uma chave válida, renovando se já venceu. Null = precisa conectar (ou reconectar) a agenda.
export async function chaveValida(): Promise<string | null> {
  const chave = await lerChave()
  if (!chave) return null
  if (!chave.expira_em || new Date(chave.expira_em).getTime() > Date.now() + 60_000) return chave.access_token
  if (!chave.refresh_token) return null
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: chave.refresh_token, grant_type: 'refresh_token',
      client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  })
  const novos = await res.json()
  if (!novos.access_token) return null
  await guardarChave(novos)
  return novos.access_token
}
