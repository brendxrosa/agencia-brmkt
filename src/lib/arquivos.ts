import { createClient } from '@/lib/supabase/client'

// Envia um arquivo e devolve o link. O nome é limpo (acento e espaço derrubavam o envio sem avisar).
export async function enviarArquivo(arquivo: File, pasta: string): Promise<string> {
  const supabase = createClient()
  const nome = arquivo.name
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-').slice(-80)
  // Pedaço aleatório no caminho: contrato e boleto não podem ter endereço fácil de adivinhar.
  const caminho = `${pasta}/${crypto.randomUUID()}/${Date.now()}-${nome}`
  const { error } = await supabase.storage.from('docs').upload(caminho, arquivo, { contentType: arquivo.type || undefined })
  if (error) {
    throw new Error(/size|large/i.test(error.message)
      ? 'Esse arquivo é grande demais. Coloque no Drive e cole o link.'
      : 'O arquivo não subiu. Confira a internet e tente de novo.')
  }
  return supabase.storage.from('docs').getPublicUrl(caminho).data.publicUrl
}

export const ehImagem = (url: string) => /\.(png|jpe?g|gif|webp)(\?|$)/i.test(url)
export const ehVideo = (url: string) => /\.(mp4|mov|m4v|webm)(\?|$)/i.test(url)
export const ehPdf = (url: string) => /\.pdf(\?|$)/i.test(url)
export const ehLink = (texto: string) => /^https?:\/\//i.test(texto.trim())

// Nome legível de um arquivo enviado (tira o carimbo de tempo da frente)
export function nomeDoArquivo(url: string) {
  try { return decodeURIComponent(url.split('?')[0].split('/').pop() || '').replace(/^\d{10,}-/, '') || 'Arquivo' } catch { return 'Arquivo' }
}

// Link do Drive que dá pra ver dentro da página (pasta não dá)
export function previaDoDrive(url: string): string | null {
  const arquivo = url.match(/^https:\/\/drive\.google\.com\/file\/d\/([\w-]+)/) || url.match(/^https:\/\/drive\.google\.com\/open\?id=([\w-]+)/)
  if (arquivo) return `https://drive.google.com/file/d/${arquivo[1]}/preview`
  const doc = url.match(/^https:\/\/docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([\w-]+)/)
  return doc ? `https://docs.google.com/${doc[1]}/d/${doc[2]}/preview` : null
}
