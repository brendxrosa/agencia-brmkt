import { ExternalLink, FileText } from 'lucide-react'
import { ehImagem, ehPdf, ehVideo, nomeDoArquivo, previaDoDrive } from '@/lib/arquivos'

const botao = 'btn-primary w-full flex items-center justify-center gap-2 no-underline'

// Conteúdo de um documento: texto, arquivo e link, sempre com um botão grande pra abrir.
// (No iPhone a prévia de PDF mostra só a primeira página, por isso o botão vem antes.)
export default function VerArquivo({ doc }: { doc: { titulo: string; conteudo?: string | null; link_arquivo?: string | null; drive_url?: string | null; arquivo_assinado?: string | null } }) {
  // Contrato concluído mostra a versão assinada no lugar da original.
  const { conteudo, drive_url } = doc
  const arquivo = doc.arquivo_assinado || doc.link_arquivo
  const link = doc.arquivo_assinado ? null : drive_url
  const previa = link ? previaDoDrive(link) : null
  if (!conteudo && !arquivo && !link) return <p className="text-sm text-gray-500 bg-creme rounded-xl p-4">Este documento ainda não tem texto nem arquivo.</p>
  return (
    <div className="space-y-4">
      {conteudo && <p className="bg-creme rounded-xl p-4 text-sm text-gray-700 whitespace-pre-wrap break-words leading-relaxed">{conteudo}</p>}
      {arquivo && (
        <div className="space-y-2">
          <a href={arquivo} target="_blank" rel="noopener noreferrer" className={botao}><FileText size={16} /> {doc.arquivo_assinado ? 'Abrir contrato assinado' : 'Abrir arquivo'}</a>
          {ehImagem(arquivo) ? <img src={arquivo} alt={doc.titulo} className="w-full max-h-[28rem] object-contain rounded-xl border border-gray-200 bg-gray-50" />
            : ehVideo(arquivo) ? <video src={arquivo} controls className="w-full max-h-[28rem] rounded-xl" />
            : ehPdf(arquivo) ? <iframe src={arquivo} title={doc.titulo} className="hidden sm:block w-full h-[26rem] rounded-xl border border-gray-200" />
            : <p className="text-xs text-gray-500 truncate">{nomeDoArquivo(arquivo)}</p>}
        </div>
      )}
      {link && (
        <div className="space-y-2">
          <a href={link} target="_blank" rel="noopener noreferrer" className={botao}><ExternalLink size={16} /> {/google\.com/.test(link) ? 'Abrir no Google Drive' : 'Abrir link'}</a>
          {previa && <iframe src={previa} title={doc.titulo} loading="lazy" className="hidden sm:block w-full h-[26rem] rounded-xl border border-gray-200" />}
        </div>
      )}
    </div>
  )
}
