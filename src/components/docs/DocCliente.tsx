'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { cn, formatDate } from '@/lib/utils'
import { PEDIU_AJUSTE, situacaoDoc, tipoDoc } from '@/lib/docs'
import { enviarArquivo } from '@/lib/arquivos'
import Modal from '@/components/ui/Modal'
import Conversa, { quemSou } from '@/components/Conversa'
import ResponderAprovacao from '@/components/ResponderAprovacao'
import AssinarCliente from './AssinarCliente'
import VerArquivo from './VerArquivo'

// Documento visto pela cliente: lê, abre o arquivo, aprova ou pede ajuste, e conversa.
export default function DocCliente({ doc, onClose, onRespondido }: { doc: any; onClose: () => void; onRespondido: (aprovado: boolean) => void }) {
  const supabase = createClient()
  const [versao, setVersao] = useState(0)
  const tipo = tipoDoc(doc.tipo)
  const situacao = situacaoDoc(doc)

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

  async function assinar(arquivo: File | null) {
    const autor = await quemSou()
    const url = arquivo ? await enviarArquivo(arquivo, 'contratos') : null
    const { data, error } = await supabase.from('docs')
      .update({ assinado_cliente_em: new Date().toISOString(), assinado_cliente_url: url })
      .eq('id', doc.id).eq('status_aprovacao', 'aguardando').select('id')
    if (error) throw new Error('Não consegui registrar sua assinatura. Tente de novo.')
    if (!data?.length) throw new Error('Esse contrato mudou agora há pouco. Feche e abra de novo pra ver a versão atual.')
    await supabase.from('aprovacao_comentarios').insert({ doc_id: doc.id, ...autor, autor_role: 'cliente', conteudo: '✍️ Assinei o contrato.', arquivo_url: url })
    onRespondido(true)
  }

  return (
    <Modal largo titulo={doc.titulo} onClose={onClose}
      topo={<>
        <span className={cn('badge text-xs', tipo.cor)}>{tipo.label}</span>
        {situacao === 'esperando' && <span className="badge text-xs bg-orange-100 text-orange-700">{doc.pede_assinatura ? 'Esperando sua assinatura' : 'Esperando sua aprovação'}</span>}
        {situacao === 'assinar' && <span className="badge text-xs bg-blue-100 text-blue-700">Você assinou, falta a agência</span>}
        {doc.status_aprovacao === 'aprovado' && <span className="badge text-xs bg-emerald-100 text-emerald-700">{doc.pede_assinatura ? 'Assinado' : 'Aprovado'}{doc.data_aprovacao ? ' em ' + formatDate(doc.data_aprovacao, 'dd/MM') : ''}</span>}
        {doc.status_aprovacao === 'reprovado' && <span className="badge text-xs bg-red-100 text-red-700">Em ajuste pela agência</span>}
      </>}
      rodape={situacao === 'esperando' && (doc.pede_assinatura
        ? <AssinarCliente doc={doc} onAssinar={assinar} onAjuste={m => responder('reprovado', PEDIU_AJUSTE + m)} />
        : <ResponderAprovacao onAprovar={() => responder('aprovado', '✅ Documento aprovado.')} onAjuste={m => responder('reprovado', PEDIU_AJUSTE + m)} />
      )}>
      <VerArquivo doc={doc} />
      <Conversa itemId={doc.id} papel="cliente" versao={versao} />
    </Modal>
  )
}
