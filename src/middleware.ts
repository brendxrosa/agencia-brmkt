import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { createServerClient, type CookieOptions } from '@supabase/ssr'

// Porta de entrada: painel e portal só abrem com login, e cliente não entra no painel da agência.
// Também renova o login aqui, porque página de servidor não consegue gravar cookie.
export async function middleware(request: NextRequest) {
  let resposta = NextResponse.next({ request: { headers: request.headers } })

  function gravar(nome: string, valor: string, opcoes: CookieOptions) {
    request.cookies.set(nome, valor)
    const anteriores = resposta.cookies.getAll()
    resposta = NextResponse.next({ request: { headers: request.headers } })
    anteriores.forEach(c => resposta.cookies.set(c))
    resposta.cookies.set({ name: nome, value: valor, ...opcoes })
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get: (nome: string) => request.cookies.get(nome)?.value,
        set: gravar,
        remove: (nome: string, opcoes: CookieOptions) => gravar(nome, '', { ...opcoes, maxAge: 0 }),
      },
    }
  )

  const irPara = (caminho: string) => {
    const r = NextResponse.redirect(new URL(caminho, request.url))
    resposta.cookies.getAll().forEach(c => r.cookies.set(c))
    return r
  }

  const noPainel = request.nextUrl.pathname.startsWith('/dashboard')
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return irPara(noPainel ? '/auth/login' : '/auth/cliente-login')

  if (noPainel) {
    const { data: perfil, error } = await supabase.from('profiles').select('role, ativo').eq('id', user.id).maybeSingle()
    if (error) return resposta // falha momentânea não expulsa ninguém; os dados têm a própria trava no banco
    if (!perfil || perfil.ativo === false) return irPara('/auth/login')
    if (perfil.role === 'cliente') return irPara('/cliente')
  }
  return resposta
}

export const config = { matcher: ['/dashboard/:path*', '/cliente/:path*'] }
