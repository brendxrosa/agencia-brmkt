// Google Agenda da Brenda, só no servidor. Nunca devolve título nem detalhe de compromisso pro site público.
import { supabaseAdmin } from '@/lib/servidor'

const API = 'https://www.googleapis.com/calendar/v3'
export type Intervalo = { inicio: string; fim: string }

async function acesso(): Promise<string | null> {
  const db = supabaseAdmin()
  const { data } = await db.from('profiles')
    .select('id, google_access_token, google_refresh_token, google_token_expiry')
    .eq('role', 'admin').not('google_access_token', 'is', null).limit(1).maybeSingle()
  if (!data) return null
  const vence = data.google_token_expiry ? new Date(data.google_token_expiry).getTime() : 0
  if (vence > Date.now() + 60000) return data.google_access_token
  if (!data.google_refresh_token) return null

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      refresh_token: data.google_refresh_token,
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
      grant_type: 'refresh_token',
    }),
  })
  const novo = await res.json()
  if (!novo.access_token) { console.error('Google Agenda: renovação recusada', novo.error); return null }
  await db.from('profiles').update({
    google_access_token: novo.access_token,
    google_token_expiry: new Date(Date.now() + novo.expires_in * 1000).toISOString(),
  }).eq('id', data.id)
  return novo.access_token
}

// Usa a consulta "livre/ocupado" do Google, que só devolve horários. null = agenda fora do ar ou desconectada.
export async function ocupadosNoGoogle(de: Date, ate: Date): Promise<Intervalo[] | null> {
  try {
    const token = await acesso()
    if (!token) return null
    const res = await fetch(`${API}/freeBusy`, {
      method: 'POST', cache: 'no-store',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ timeMin: de.toISOString(), timeMax: ate.toISOString(), items: [{ id: 'primary' }] }),
    })
    const cal = (await res.json())?.calendars?.primary
    if (!res.ok || !cal || cal.errors) return null
    return (cal.busy || []).map((b: { start: string; end: string }) => ({ inicio: b.start, fim: b.end }))
  } catch (e) {
    console.error('Google Agenda:', e)
    return null
  }
}

export async function criarNoGoogle(ev: { titulo: string; descricao: string; local: string } & Intervalo): Promise<string | null> {
  try {
    const token = await acesso()
    if (!token) return null
    const res = await fetch(`${API}/calendars/primary/events`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        summary: ev.titulo, description: ev.descricao, location: ev.local,
        start: { dateTime: ev.inicio, timeZone: 'America/Bahia' },
        end: { dateTime: ev.fim, timeZone: 'America/Bahia' },
      }),
    })
    return (await res.json())?.id || null
  } catch (e) {
    console.error('Google Agenda:', e)
    return null
  }
}
