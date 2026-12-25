import { supabaseAdmin as admin, usuarioAdmin } from '@/lib/servidor'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  if (!await usuarioAdmin(request)) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  try {
    const body = await request.json()
    const { email, senha, nome, role, cargo, modulos, cliente_id } = body

    if (!email || !senha || !nome || !role) {
      return NextResponse.json({ error: 'Campos obrigatórios faltando' }, { status: 400 })
    }
    if (role === 'cliente' && !cliente_id) {
      return NextResponse.json({ error: 'Escolha de qual cliente é esse acesso' }, { status: 400 })
    }

    // Usa a service role key — só disponível no servidor
    const supabaseAdmin = admin()

    // Cria o usuário no Auth
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: senha,
      email_confirm: true,
    })

    if (authError) throw authError
    if (!authData.user) throw new Error('Usuário não criado')

    const userId = authData.user.id

    // Cria o profile
    const { error: profileError } = await supabaseAdmin.from('profiles').insert({
      id: userId, email, nome, role,
      ...(cliente_id ? { cliente_id } : {})
    })
    if (profileError) {
      await supabaseAdmin.auth.admin.deleteUser(userId) // não deixa um login pela metade
      throw profileError
    }

    // Se for equipe, cria registro na tabela equipe
    if (role === 'equipe' || role === 'admin') {
      await supabaseAdmin.from('equipe').insert({
        profile_id: userId,
        cargo: cargo || '',
        modulos_acesso: modulos || ['clientes','kanban','calendario','tarefas'],
        ativo: true
      })
    }

    return NextResponse.json({ success: true, userId })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
