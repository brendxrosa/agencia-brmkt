// Documentos: tipos, situações e textos usados nos dois lados (agência e cliente).
export const TIPOS_DOC: Record<string, { label: string; cor: string }> = {
  estrategia: { label: 'Estratégia', cor: 'bg-purple-100 text-purple-700' },
  planejamento: { label: 'Planejamento', cor: 'bg-teal-100 text-teal-700' },
  calendario: { label: 'Calendário', cor: 'bg-indigo-100 text-indigo-700' },
  curadoria: { label: 'Curadoria', cor: 'bg-pink-100 text-pink-700' },
  briefing: { label: 'Briefing', cor: 'bg-blue-100 text-blue-700' },
  referencia: { label: 'Referência', cor: 'bg-orange-100 text-orange-700' },
  relatorio: { label: 'Relatório', cor: 'bg-yellow-100 text-yellow-800' },
  contrato: { label: 'Contrato', cor: 'bg-emerald-100 text-emerald-700' },
  boleto: { label: 'Boleto', cor: 'bg-yellow-100 text-yellow-800' },
  nota_fiscal: { label: 'Nota fiscal', cor: 'bg-green-100 text-green-700' },
  comprovante: { label: 'Comprovante', cor: 'bg-teal-100 text-teal-700' },
  nota: { label: 'Nota', cor: 'bg-gray-100 text-gray-700' },
  outro: { label: 'Outro', cor: 'bg-rose-100 text-rose-700' },
}
export const TIPOS_FINANCEIROS = ['boleto', 'nota_fiscal', 'comprovante']

export function tipoDoc(tipo?: string | null) {
  if (tipo && TIPOS_DOC[tipo]) return TIPOS_DOC[tipo]
  const label = (tipo || 'documento').replace(/_/g, ' ')
  return { label: label.charAt(0).toUpperCase() + label.slice(1), cor: 'bg-gray-100 text-gray-700' }
}

export type SituacaoDoc = 'ajuste' | 'assinar' | 'esperando' | 'aprovado' | 'ver' | 'rascunho' | 'arquivado'

// Uma situação só por documento, juntando o status e o "cliente vê"
export function situacaoDoc(d: { status_aprovacao?: string | null; visivel_cliente?: boolean | null; pede_assinatura?: boolean | null; assinado_cliente_em?: string | null }): SituacaoDoc {
  if (d.status_aprovacao === 'reprovado') return 'ajuste'
  if (d.status_aprovacao === 'aguardando') return d.pede_assinatura && d.assinado_cliente_em ? 'assinar' : 'esperando'
  if (d.status_aprovacao === 'aprovado') return 'aprovado'
  if (d.status_aprovacao === 'arquivado') return 'arquivado'
  return d.visivel_cliente ? 'ver' : 'rascunho'
}

export const SITUACOES: Record<SituacaoDoc, { label: string; aba: string; cor: string }> = {
  ajuste: { label: 'Cliente pediu ajuste', aba: 'Precisa de ajuste', cor: 'bg-red-100 text-red-700' },
  assinar: { label: 'Cliente assinou, falta você', aba: 'Falta você assinar', cor: 'bg-lima text-lima-texto' },
  esperando: { label: 'Esperando a cliente', aba: 'Com a cliente', cor: 'bg-orange-100 text-orange-700' },
  aprovado: { label: 'Aprovado', aba: 'Aprovados', cor: 'bg-emerald-100 text-emerald-700' },
  ver: { label: 'Cliente só vê', aba: 'Só pra ver', cor: 'bg-blue-100 text-blue-700' },
  rascunho: { label: 'Só a agência vê', aba: 'Só a agência', cor: 'bg-gray-100 text-gray-600' },
  arquivado: { label: 'Arquivado', aba: 'Arquivados', cor: 'bg-gray-200 text-gray-600' },
}

export const PEDIU_AJUSTE = '✏️ Pediu ajuste: '

// Serviço gratuito do governo pra assinar um PDF com a conta gov.br (prata ou ouro)
export const ASSINAR_GOVBR = 'https://www.gov.br/governodigital/pt-br/identidade/assinatura-eletronica'
