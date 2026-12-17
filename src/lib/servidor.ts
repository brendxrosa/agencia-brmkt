// Utilidades só do servidor (rotas de API). Nunca importar em componente 'use client'.
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export function supabaseAdmin() {
  return createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

// Garante que quem chamou é da agência (admin ou equipe). Devolve o id ou null.
// O navegador manda o token do login no cabeçalho Authorization (ver lib/api.ts).
export let motivoNegado = ''
export async function usuarioDaEquipe(request?: Request): Promise<string | null> {
  motivoNegado = !process.env.SUPABASE_SERVICE_ROLE_KEY ? 'servidor-sem-chave' : ''
  let user: { id: string } | null = null
  const bearer = request?.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (bearer && bearer !== process.env.CRON_SECRET) {
    user = (await supabaseAdmin().auth.getUser(bearer)).data.user
  } else {
    // Plano B: cookies (@supabase/ssr 0.1 lê com get(nome))
    const cookieStore = cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { get: (nome: string) => cookieStore.get(nome)?.value, set() {}, remove() {} } }
    )
    user = (await supabase.auth.getUser()).data.user
  }
  if (!user) { motivoNegado ||= bearer ? 'token-recusado' : 'sem-token'; return null }
  const { data } = await supabaseAdmin().from('profiles').select('role').eq('id', user.id).single()
  if (!(data && ['admin', 'equipe'].includes(data.role))) { motivoNegado ||= 'perfil-sem-acesso'; return null }
  return user.id
}

// Data (AAAA-MM-DD) + hora (HH:MM) no horário de Salvador (sem horário de verão, UTC-3)
export function momentoSalvador(data: string, hora: string): Date {
  return new Date(`${data}T${hora.slice(0, 5)}:00-03:00`)
}
