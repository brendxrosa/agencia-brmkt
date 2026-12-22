// Regras do agendamento que rodam no servidor.
import { supabaseAdmin } from '@/lib/servidor'
import { ocupadosNoGoogle, type Intervalo } from '@/lib/agenda-google'
import { ABRE, FECHA, SEGURA_PEDIDO_H, emSalvador, instante } from '@/lib/portfolio'

// Aprovados sempre ocupam; pendentes seguram o horário por um tempo.
export async function ocupadosNosPedidos(de: Date, ate: Date, ignorar?: string): Promise<Intervalo[]> {
  const { data, error } = await supabaseAdmin().from('agendamentos')
    .select('id, inicio, fim, status, created_at')
    .in('status', ['pendente', 'aprovado'])
    .lt('inicio', ate.toISOString()).gt('fim', de.toISOString())
  if (error) throw new Error(error.message)
  const limite = Date.now() - SEGURA_PEDIDO_H * 3600000
  return (data || [])
    .filter(a => a.id !== ignorar && (a.status === 'aprovado' || new Date(a.created_at).getTime() > limite))
    .map(a => ({ inicio: a.inicio, fim: a.fim }))
}

export async function agendaDoPeriodo(de: Date, ate: Date, ignorar?: string) {
  const [google, pedidos] = await Promise.all([ocupadosNoGoogle(de, ate), ocupadosNosPedidos(de, ate, ignorar)])
  return { conectada: google !== null, intervalos: (google || []).concat(pedidos) }
}

// Transforma os intervalos em { '2026-12-28': [9, 10, 11] }: só horas ocupadas, sem nenhum detalhe.
export function horasOcupadas(intervalos: Intervalo[], de: Date, ate: Date) {
  const dias: Record<string, number[]> = {}
  for (let t = de.getTime(); t < ate.getTime(); t += 86400000) {
    const { dia } = emSalvador(new Date(t))
    const horas: number[] = []
    for (let h = ABRE; h < FECHA; h++) {
      const a = instante(dia, h).getTime(), b = a + 3600000
      if (intervalos.some(i => new Date(i.inicio).getTime() < b && new Date(i.fim).getTime() > a)) horas.push(h)
    }
    if (horas.length) dias[dia] = horas
  }
  return dias
}

export const temConflito = (intervalos: Intervalo[], inicio: Date, fim: Date) =>
  intervalos.some(i => new Date(i.inicio) < fim && new Date(i.fim) > inicio)

// Notificação no celular só pra Brenda (admin), nunca pras clientes.
export async function avisarBrenda(titulo: string, corpo: string) {
  try {
    if (!process.env.NEXT_PUBLIC_VAPID_KEY || !process.env.VAPID_PRIVATE_KEY) return
    const db = supabaseAdmin()
    const { data: admins } = await db.from('profiles').select('id').eq('role', 'admin')
    const { data: subs } = await db.from('push_subscriptions').select('endpoint, keys').in('user_id', (admins || []).map(a => a.id))
    if (!subs?.length) return
    const webpush = (await import('web-push')).default
    webpush.setVapidDetails('mailto:contatobrendarosa@gmail.com', process.env.NEXT_PUBLIC_VAPID_KEY, process.env.VAPID_PRIVATE_KEY)
    const texto = JSON.stringify({ title: titulo, body: corpo, url: '/dashboard/agendamentos' })
    await Promise.allSettled(subs.map(s => webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, texto)))
  } catch (e) { console.error('Aviso de agendamento:', e) }
}
