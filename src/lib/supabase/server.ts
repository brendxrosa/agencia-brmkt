import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { cookies } from 'next/headers'

// @supabase/ssr 0.1 usa get/set/remove (getAll/setAll só existe a partir da 0.4 e era ignorado aqui).
export function createClient() {
  const cookieStore = cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get: (nome: string) => cookieStore.get(nome)?.value,
        // Em página de servidor não dá pra gravar cookie; quem renova o login é o middleware.
        set(nome: string, valor: string, opcoes: CookieOptions) { try { cookieStore.set(nome, valor, opcoes) } catch {} },
        remove(nome: string, opcoes: CookieOptions) { try { cookieStore.set(nome, '', { ...opcoes, maxAge: 0 }) } catch {} },
      },
    }
  )
}
