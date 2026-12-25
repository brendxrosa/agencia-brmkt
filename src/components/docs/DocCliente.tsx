'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { cn, formatDate } from '@/lib/utils'
import { PEDIU_AJUSTE, tipoDoc } from '@/lib/docs'
import Modal from '@/components/ui/Modal'
import Conversa, { quemSou } from '@/components/Conversa'
import ResponderAprovacao from '@/components/ResponderAprovacao'
import VerArquivo from './VerArquivo'

// Documento visto pela cliente: lê, abre o arquivo, aprova ou pede ajuste, e conversa.
export default function DocCliente({ doc, onClose, onRespondido }: { doc: any; onClose: () => void; onRespondido: (aprovado: boolean) => void }) {
  const supabase = createClient()
  const [versao, setVersao] = useState(0)
  const tipo = tipoDoc(doc.tipo)

  async function responder(status: 'aprovado' | 'reprovado', texto: string) {
    const autor = await quemSou()
    // Só responde se ainda está esperando: evita aprovar uma versão que a agência já recolheu.
    const { data, error } = await supabase.from('docs')
      .update({ status_aprovacao: status, data_aprovacao: new Date().toISOString() })
      .eq('id', doc.id).eq('status_aprovacao', 'aguardando').select('id')
    if (error) throw new Error('Não consegui salvar sua resposta. Tente de novo.')
    if (!data?.length) throw new Error('Esse documento mudou agora há pouco. Feche e abra de novo pra ver a versão atual.')
    const { error: erroTexto } = await supabase.from('aprovacao_comentarios')
      .insert({ doc_id: doc.id, ...autor, autor_role: 'cliente', conteudo: texto })
    if (erroTexto && status === 'reprovado') alert('O pedido de ajuste foi, mas o texto não. Escreva o motivo na conversa do documento, por favor.')
    setVersao(v => v + 1)
    onRespondido(status === 'aprovado')
  }

  return (
    <Modal largo titulo={doc.titulo} onClose={onClose}
      topo={<>
        <span className={cn('badge text-xs', tipo.cor)}>{tipo.label}</span>
        {doc.status_aprovacao === 'aguardando' && <span className="badge text-xs bg-orange-100 text-orange-700">Esperando sua aprovação</span>}
        {doc.status_aprovacao === 'aprovado' && <span className="badge text-xs bg-emerald-100 text-emerald-700">Aprovado{doc.data_aprovacao ? ' em ' + formatDate(doc.data_aprovacao, 'dd/MM') : ''}</span>}
        {doc.status_aprovacao === 'reprovado' && <span className="badge text-xs bg-red-100 text-red-700">Em ajuste pela agência</span>}
      </>}
      rodape={doc.status_aprovacao === 'aguardando' && (
        <ResponderAprovacao onAprovar={() => responder('aprovado', '✅ Documento aprovado.')} onAjuste={m => responder('reprovado', PEDIU_AJUSTE + m)} />
      )}>
      <VerArquivo doc={doc} />
      <Conversa itemId={doc.id} papel="cliente" versao={versao} />
    </Modal>
  )
}
