'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency } from '@/lib/utils'
import { hojeBahia, nomeMes, somaMes } from '@/lib/pagamentos'
import Modal from '@/components/ui/Modal'

// Cria de uma vez as mensalidades do contrato. Depois é só colocar boleto e link em cada mês.
export default function GerarMeses({ clientes, pagamentos, onClose, onSalvo }: {
  clientes: any[]; pagamentos: any[]; onClose: () => void; onSalvo: (aviso: string) => void
}) {
  const supabase = createClient()
  const [clienteId, setClienteId] = useState('')
  const [valor, setValor] = useState('')
  const [dia, setDia] = useState('10')
  const [inicio, setInicio] = useState(somaMes(hojeBahia().slice(0, 7), 1))
  const [qtd, setQtd] = useState('3')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  const n = Math.max(0, Math.min(24, Number(qtd) || 0))
  const diaOk = Math.max(1, Math.min(28, Number(dia) || 10))
  const jaTem = (ym: string) => pagamentos.some(p => p.cliente_id === clienteId && (String(p.vencimento).slice(0, 7) === ym || p.mes_referencia === nomeMes(ym)))
  const meses = inicio ? Array.from({ length: n }, (_, i) => somaMes(inicio, i)) : []
  const novos = meses.filter(ym => !jaTem(ym))
  const v = Number(valor.replace(',', '.'))

  async function criar() {
    if (!clienteId || !(v > 0)) return setErro('Escolha a cliente e o valor.')
    if (!novos.length) return setErro('Esses meses já existem.')
    setSalvando(true)
    const { error } = await supabase.from('pagamentos').insert(novos.map(ym => ({
      cliente_id: clienteId, valor: v, mes_referencia: nomeMes(ym), vencimento: ym + '-' + String(diaOk).padStart(2, '0'), status: 'pendente',
    })))
    if (error) { setErro('Não criou: ' + error.message); return setSalvando(false) }
    onSalvo(`${novos.length} mês(es) criado(s). Agora é só colocar o boleto e os links em cada um.`)
  }

  return (
    <Modal titulo="Gerar meses do contrato" onClose={onClose}
      rodape={<>
        {erro && <p className="text-sm text-red-600 mb-3" role="alert">{erro}</p>}
        <button onClick={criar} disabled={salvando} className="btn-primary w-full justify-center py-3">{salvando ? 'Criando...' : `Criar ${novos.length} mês(es)`}</button>
      </>}>
      <p className="bg-creme rounded-xl p-4 text-sm text-gray-700">Assim que você criar, os meses aparecem no portal da cliente. Se for renovação, espere o aditivo assinado.</p>
      <div><label className="label" htmlFor="g-cli">Cliente</label>
        <select id="g-cli" className="input" value={clienteId} onChange={e => {
          const c = clientes.find(x => x.id === e.target.value)
          setClienteId(e.target.value); setErro('')
          if (c?.valor_mensal) setValor(String(c.valor_mensal))
          if (c?.dia_vencimento) setDia(String(c.dia_vencimento))
        }}>
          <option value="">Selecione</option>
          {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select></div>
      <div className="grid grid-cols-2 gap-4">
        <div><label className="label" htmlFor="g-val">Valor por mês</label><input id="g-val" className="input" inputMode="decimal" value={valor} onChange={e => { setValor(e.target.value); setErro('') }} /></div>
        <div><label className="label" htmlFor="g-dia">Vence todo dia</label><input id="g-dia" className="input" type="number" min={1} max={28} value={dia} onChange={e => setDia(e.target.value)} /></div>
        <div><label className="label" htmlFor="g-ini">Primeiro mês</label><input id="g-ini" className="input" type="month" value={inicio} onChange={e => setInicio(e.target.value)} /></div>
        <div><label className="label" htmlFor="g-qtd">Quantos meses</label><input id="g-qtd" className="input" type="number" min={1} max={24} value={qtd} onChange={e => setQtd(e.target.value)} /></div>
      </div>
      {clienteId && meses.length > 0 && (
        <ul className="text-sm divide-y divide-vinho/10">
          {meses.map(ym => <li key={ym} className="py-2 flex justify-between gap-3"><span>{nomeMes(ym)}, dia {diaOk}</span><span className="text-gray-600">{jaTem(ym) ? 'já existe, não mexo' : formatCurrency(v || 0)}</span></li>)}
        </ul>
      )}
    </Modal>
  )
}
