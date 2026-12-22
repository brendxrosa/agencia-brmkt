// Portfólio de modelo da Brenda: serviços, regras de agendamento e contas.
// Usado no site público (/brenda-rosa), nas rotas /api/agendamentos e na página de aprovação.

export type Servico = { id: string; nome: string; detalhe: string; preco: number; horas: number }

export const SERVICOS: Servico[] = [
  { id: 'producao', nome: '1 produção', detalhe: 'Até 3 horas', preco: 120, horas: 3 },
  { id: 'producao-2-olhos', nome: '1 produção com 2 técnicas de olho', detalhe: 'Duas técnicas de olho no mesmo dia', preco: 150, horas: 3 },
  { id: 'make-penteado', nome: 'Make + penteado', detalhe: 'Até 4 horas', preco: 140, horas: 4 },
  { id: 'penteado', nome: 'Penteado', detalhe: 'Até 3 técnicas', preco: 170, horas: 3 },
  { id: 'diaria-5', nome: 'Diária de 5 horas', detalhe: 'Até 5 horas', preco: 170, horas: 5 },
  { id: 'diaria-7', nome: 'Diária de 7 horas', detalhe: 'Até 7 horas', preco: 230, horas: 7 },
  { id: 'combo-mes', nome: 'Combo do mês', detalhe: '4 produções, 1 por semana', preco: 420, horas: 3 },
]

export const HORA_EXTRA = 30
export const MAX_EXTRAS = 5
export const SINAL = 0.3
export const ABRE = 8 // primeira hora que pode começar
export const FECHA = 20 // última hora que pode terminar
export const ANTECEDENCIA_H = 24
export const SEGURA_PEDIDO_H = 48 // pedido sem resposta segura o horário por esse tempo
export const MESES_A_FRENTE = 3

export const PIX_CHAVE = '71982386106'
export const TELEFONE = '(71) 98238-6106'
export const WHATSAPP = '5571982386106'
export const EMAIL = 'contatobrendarosa@gmail.com'

export const servicoPorId = (id: string) => SERVICOS.find(s => s.id === id)

export function calcular(s: Servico, extras: number) {
  const total = s.preco + extras * HORA_EXTRA
  return { total, sinal: Math.round(total * SINAL * 100) / 100, horas: s.horas + extras }
}

export const reais = (v: number) =>
  'R$ ' + Number(v).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')

// Salvador é sempre UTC-3
export const instante = (dia: string, hora: number) => new Date(`${dia}T${String(hora).padStart(2, '0')}:00:00-03:00`)
export const emSalvador = (d: Date) => {
  const iso = new Date(d.getTime() - 3 * 3600000).toISOString()
  return { dia: iso.slice(0, 10), hora: Number(iso.slice(11, 13)) }
}
export const diaBonito = (dia: string) => {
  const [a, m, d] = dia.split('-').map(Number)
  return new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
}

// Horas que o trabalho ocupa cabem no dia e estão livres?
export function cabe(ocupadas: number[], inicio: number, horas: number) {
  if (inicio < ABRE || inicio + horas > FECHA) return false
  for (let h = inicio; h < inicio + horas; h++) if (ocupadas.indexOf(h) >= 0) return false
  return true
}
