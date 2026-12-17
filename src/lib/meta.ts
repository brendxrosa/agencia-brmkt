// Publicação no Instagram pela API da Meta (Instagram Graph API, via Página do Facebook).
// Só servidor. Fluxo: cria "container" da mídia -> espera a Meta processar -> publica.
import type { SupabaseClient } from '@supabase/supabase-js'

export const GRAPH = 'https://graph.facebook.com/v23.0'
export const ESCOPOS_META = [
  'pages_show_list', 'pages_read_engagement', 'business_management',
  'instagram_basic', 'instagram_content_publish',
].join(',')

const ehVideo = (url: string) => /\.(mp4|mov|m4v)(\?|$)/i.test(url)
const ehFoto = (url: string) => /\.(jpe?g)(\?|$)/i.test(url)

export class ErroPublicacao extends Error {
  definitivo: boolean
  constructor(msg: string, definitivo = false) { super(msg); this.definitivo = definitivo }
}

async function graph(caminho: string, params: Record<string, string>, metodo: 'GET' | 'POST' = 'POST') {
  const url = new URL(`${GRAPH}/${caminho}`)
  const body = new URLSearchParams(params)
  const res = metodo === 'GET'
    ? await fetch(`${url}?${body}`, { cache: 'no-store' })
    : await fetch(url, { method: 'POST', body, cache: 'no-store' })
  const json = await res.json().catch(() => ({}))
  if (!res.ok || json.error) {
    const e = json.error || {}
    // 190 = token inválido/expirado; 10/200 = sem permissão: não adianta tentar de novo
    const definitivo = [190, 10, 200].includes(e.code)
    const msg = e.error_user_msg || e.message || `Erro ${res.status} da Meta`
    throw new ErroPublicacao(definitivo && e.code === 190 ? 'A conexão com o Instagram expirou. Conecte de novo em Conexões.' : msg, definitivo)
  }
  return json
}

// Valida o post antes de programar. Devolve a lista de problemas (vazia = ok).
export function problemasDoPost(post: any): string[] {
  const p: string[] = []
  const midias: string[] = (post.midias_urls || []).filter((u: string) => u.includes('supabase.co'))
  const fotos = midias.filter(ehFoto), videos = midias.filter(ehVideo)
  if (!post.data_publicacao) p.push('Falta a data de publicação.')
  if (!post.hora_publicacao) p.push('Falta o horário de publicação.')
  if (!midias.length) p.push('Falta anexar a arte (foto ou vídeo) no espaço "Arte do post".')
  if (midias.length && midias.length !== fotos.length + videos.length) p.push('Tem arquivo que o Instagram não aceita. Use foto (JPG) ou vídeo (MP4/MOV).')
  switch (post.tipo) {
    case 'carrossel': if (midias.length < 2 || midias.length > 10) p.push('Carrossel precisa de 2 a 10 arquivos.'); break
    case 'reels': if (videos.length !== 1 || midias.length !== 1) p.push('Reels precisa de exatamente 1 vídeo.'); break
    case 'feed': if (midias.length > 1) p.push('Feed leva 1 arquivo só. Se forem vários, mude o formato pra Carrossel.'); break
    case 'stories': if (midias.length > 1) p.push('Stories programado leva 1 arquivo por post.'); break
    case 'tiktok': p.push('TikTok ainda não é publicado pela plataforma.'); break
  }
  if (post.tipo !== 'stories' && !(post.legenda || '').trim()) p.push('Falta a legenda.')
  return p
}

type Conta = { ig_user_id: string; page_access_token: string }

async function criarContainer(post: any, conta: Conta): Promise<string> {
  const token = conta.page_access_token
  const ig = conta.ig_user_id
  const midias: string[] = (post.midias_urls || []).filter((u: string) => u.includes('supabase.co'))
  const legenda = (post.legenda || '').trim()

  if (post.tipo === 'carrossel') {
    const filhos: string[] = []
    for (const url of midias) {
      const r = await graph(`${ig}/media`, ehVideo(url)
        ? { media_type: 'VIDEO', video_url: url, is_carousel_item: 'true', access_token: token }
        : { image_url: url, is_carousel_item: 'true', access_token: token })
      filhos.push(r.id)
    }
    // Vídeos dentro do carrossel precisam terminar de processar antes do "pai"
    for (const id of filhos) { if (!await esperarContainer(id, token, 15_000)) throw new ErroPublicacao("Os vídeos do carrossel ainda estão processando na Meta; tento de novo na próxima rodada.") }
    const r = await graph(`${ig}/media`, { media_type: 'CAROUSEL', children: filhos.join(','), caption: legenda, access_token: token })
    return r.id
  }

  const url = midias[0]
  if (post.tipo === 'stories') {
    const r = await graph(`${ig}/media`, ehVideo(url)
      ? { media_type: 'STORIES', video_url: url, access_token: token }
      : { media_type: 'STORIES', image_url: url, access_token: token })
    return r.id
  }
  if (post.tipo === 'reels' || ehVideo(url)) {
    const r = await graph(`${ig}/media`, { media_type: 'REELS', video_url: url, caption: legenda, share_to_feed: 'true', access_token: token })
    return r.id
  }
  const r = await graph(`${ig}/media`, { image_url: url, caption: legenda, access_token: token })
  return r.id
}

// Espera a Meta terminar de processar. Devolve true se pronto, false se ainda processando.
async function esperarContainer(id: string, token: string, limiteMs: number): Promise<boolean> {
  const inicio = Date.now()
  while (true) {
    const r = await graph(id, { fields: 'status_code,status', access_token: token }, 'GET')
    if (r.status_code === 'FINISHED') return true
    if (r.status_code === 'ERROR' || r.status_code === 'EXPIRED') {
      throw new ErroPublicacao(`A Meta não aceitou o arquivo (${r.status || r.status_code}). Confira formato e tamanho.`, true)
    }
    if (Date.now() - inicio > limiteMs) return false
    await new Promise(res => setTimeout(res, 4000))
  }
}

// Processa um post da fila. Retorna o novo estado salvo.
export async function processarPost(db: SupabaseClient, post: any): Promise<string> {
  const { data: conta } = await db.from('contas_sociais')
    .select('ig_user_id, page_access_token').eq('cliente_id', post.cliente_id).not('ig_user_id', 'is', null).maybeSingle()
  const meta = post.publicacao_meta || {}
  try {
    if (!conta?.page_access_token) throw new ErroPublicacao('Essa cliente ainda não tem Instagram conectado (Conexões).', true)
    const problemas = problemasDoPost(post)
    if (problemas.length) throw new ErroPublicacao(problemas.join(' '), true)

    if (!meta.container_id) {
      meta.container_id = await criarContainer(post, conta as Conta)
      await db.from('posts').update({ publicacao_meta: meta }).eq('id', post.id)
    }
    const pronto = await esperarContainer(meta.container_id, conta.page_access_token, 25_000)
    if (!pronto) {
      // Vídeo ainda processando: a próxima rodada do robô continua daqui
      await db.from('posts').update({ publicacao_status: 'publicando', publicacao_meta: meta }).eq('id', post.id)
      return 'publicando'
    }
    const pub = await graph(`${conta.ig_user_id}/media_publish`, { creation_id: meta.container_id, access_token: conta.page_access_token })
    meta.media_id = pub.id
    let link: string | null = null
    try { link = (await graph(pub.id, { fields: 'permalink', access_token: conta.page_access_token }, 'GET')).permalink || null } catch {}
    await db.from('posts').update({
      publicacao_status: 'publicado', publicacao_erro: null, publicacao_meta: meta,
      publicado_em: new Date().toISOString(), publicado_link: link, status_interno: 'publicado',
    }).eq('id', post.id)
    return 'publicado'
  } catch (e: any) {
    const tentativas = (post.publicacao_tentativas || 0) + 1
    const desiste = e instanceof ErroPublicacao && e.definitivo || tentativas >= 3
    await db.from('posts').update({
      publicacao_status: desiste ? 'falhou' : 'agendado',
      publicacao_erro: String(e?.message || e).slice(0, 500),
      publicacao_tentativas: tentativas,
      // Container com erro não serve pra nova tentativa
      publicacao_meta: desiste ? meta : { ...meta, container_id: undefined },
    }).eq('id', post.id)
    return desiste ? 'falhou' : 'agendado'
  }
}
