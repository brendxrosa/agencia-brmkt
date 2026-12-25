// Utilidades só do servidor (rotas de API). Nunca importar em componente 'use client'.
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient as createServerSession } from '@/lib/supabase/server'

export function supabaseAdmin() {
  return createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

// Garante que quem chamou tem um dos papéis pedidos e está com o acesso ativo. Devolve o id ou null.
// O navegador manda o token do login no cabeçalho Authorization (ver lib/api.ts); sem ele, vale o cookie.
export let motivoNegado = ''
async function usuarioComPapel(papeis: string[], request?: Request): Promise<string | null> {
  motivoNegado = !process.env.SUPABASE_SERVICE_ROLE_KEY ? 'servidor-sem-chave' : ''
  let user: { id: string } | null = null
  const bearer = request?.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (bearer && bearer !== process.env.CRON_SECRET) {
    user = (await supabaseAdmin().auth.getUser(bearer)).data.user
  } else {
    user = (await createServerSession().auth.getUser()).data.user
  }
  if (!user) { motivoNegado ||= bearer ? 'token-recusado' : 'sem-token'; return null }
  const { data } = await supabaseAdmin().from('profiles').select('role, ativo').eq('id', user.id).single()
  if (!data || data.ativo === false || !papeis.includes(data.role)) { motivoNegado ||= 'perfil-sem-acesso'; return null }
  return user.id
}

export const usuarioDaEquipe = (request?: Request) => usuarioComPapel(['admin', 'equipe'], request)
export const usuarioAdmin = (request?: Request) => usuarioComPapel(['admin'], request)

// Data (AAAA-MM-DD) + hora (HH:MM) no horário de Salvador (sem horário de verão, UTC-3)
export function momentoSalvador(data: string, hora: string): Date {
  return new Date(`${data}T${hora.slice(0, 5)}:00-03:00`)
}
