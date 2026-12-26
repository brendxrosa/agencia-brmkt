// Pagamentos: a mesma leitura de situação nos dois lados (agência e cliente).
export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

export const hojeBahia = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bahia' })
export const nomeMes = (ym: string) => MESES[Number(ym.slice(5, 7)) - 1] + ' ' + ym.slice(0, 4)
export const somaMes = (ym: string, n: number) => {
  const [a, m] = ym.split('-').map(Number)
  const d = new Date(a, m - 1 + n, 1)
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
}

export type SituacaoPag = 'pago' | 'avisou' | 'atrasado' | 'pendente'

// "avisou" = a cliente disse que pagou e a agência ainda não confirmou: para de cobrar a cliente e avisa a agência.
export function situacaoPag(p: { status?: string | null; vencimento?: string | null; cliente_informou_em?: string | null }, hoje = hojeBahia()): SituacaoPag {
  if (p.status === 'pago') return 'pago'
  if (p.cliente_informou_em) return 'avisou'
  return p.status === 'atrasado' || (p.vencimento && String(p.vencimento).slice(0, 10) < hoje) ? 'atrasado' : 'pendente'
}
