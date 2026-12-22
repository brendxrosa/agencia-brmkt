'use client'
import { useEffect, useRef, useState } from 'react'

type Foto = { n: number; alt: string; em: string[] }
const FILTROS = [['todas', 'Todas'], ['beauty', 'Beauty'], ['noiva', 'Noiva'], ['cachos', 'Cachos e tranças'], ['moda', 'Moda e externas']]
const FOTOS: Foto[] = [
  { n: 30, alt: 'Olho esfumado, brincos dourados e blazer preto', em: ['beauty'] },
  { n: 25, alt: 'Look com corset branco e jaqueta preta diante de painel colorido', em: ['moda', 'cachos'] },
  { n: 6, alt: 'Batom vermelho e flor de tule rosa', em: ['beauty'] },
  { n: 5, alt: 'Noiva com ondas laterais e vestido ombro a ombro', em: ['noiva'] },
  { n: 17, alt: 'Cachos e maquiagem rosada, segurando um blush', em: ['beauty', 'cachos'] },
  { n: 26, alt: 'Vestido longo estampado em praia com pedras', em: ['moda', 'cachos'] },
  { n: 11, alt: 'Pele iluminada, sombra rosa e brinco de pérolas', em: ['beauty'] },
  { n: 16, alt: 'Blusa branca ombro a ombro diante de flores', em: ['beauty'] },
  { n: 21, alt: 'Três noivas, com Brenda ao centro fazendo coração com as mãos', em: ['noiva'] },
  { n: 4, alt: 'Tranças com fios dourados e maquiagem rosada', em: ['beauty', 'cachos'] },
  { n: 24, alt: 'Biquíni laranja na praia', em: ['moda'] },
  { n: 10, alt: 'Coque baixo e olho esfumado', em: ['beauty'] },
  { n: 14, alt: 'Cachos com luzes e pele iluminada', em: ['beauty', 'cachos'] },
  { n: 23, alt: 'Penteado preso alto com franja solta', em: ['beauty'] },
  { n: 7, alt: 'Cabelo liso e vestido branco com laço no ombro', em: ['noiva', 'beauty'] },
  { n: 27, alt: 'Ensaio de praia no pôr do sol, com maiô laranja', em: ['moda'] },
  { n: 12, alt: 'Perfil com brincos dourados e rabo de cavalo', em: ['beauty'] },
  { n: 19, alt: 'Sombra prateada, ondas e blazer verde', em: ['beauty'] },
  { n: 15, alt: 'Coque baixo e blazer vermelho', em: ['beauty'] },
  { n: 28, alt: 'Sorrindo, sentada, com top de crochê e calça estampada', em: ['moda'] },
  { n: 8, alt: 'Tons quentes, cabelo preso e colar com pedra vermelha', em: ['beauty'] },
  { n: 13, alt: 'Perfil com rabo de cavalo baixo e colar', em: ['beauty'] },
  { n: 20, alt: 'Ondas com luzes, sombra esfumada e vestido prateado', em: ['beauty'] },
  { n: 22, alt: 'Quatro modelos de biquíni entre coqueiros', em: ['moda'] },
  { n: 9, alt: 'Ondas soltas, sombra terrosa e colar delicado', em: ['beauty'] },
  { n: 3, alt: 'Maquiagem leve, pele natural e brincos dourados', em: ['beauty'] },
  { n: 18, alt: 'Ondas soltas e batom nude', em: ['beauty'] },
  { n: 29, alt: 'Aplicação de gloss durante produção', em: ['beauty'] },
  { n: 1, alt: 'Retrato com franja e blusa marrom', em: ['beauty'] },
  { n: 2, alt: 'Sem maquiagem, com cachos naturais', em: ['cachos'] },
]

export default function Galeria() {
  const [filtro, setFiltro] = useState('todas')
  const [aberta, setAberta] = useState<number | null>(null)
  const dlg = useRef<HTMLDialogElement>(null)
  const trilho = useRef<HTMLDivElement>(null)
  const lista = FOTOS.filter(f => filtro === 'todas' || f.em.indexOf(filtro) >= 0)

  useEffect(() => {
    const d = dlg.current, t = trilho.current
    if (aberta === null || !d || !t) return
    if (!d.open) d.showModal()
    t.scrollTo({ left: aberta * t.clientWidth, behavior: 'instant' as ScrollBehavior })
    // só ao abrir; depois quem manda é a rolagem
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberta === null])

  function mover(p: number) {
    const t = trilho.current
    if (!t) return
    const alvo = Math.max(0, Math.min(lista.length - 1, Math.round(t.scrollLeft / t.clientWidth) + p))
    t.scrollTo({ left: alvo * t.clientWidth, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  const seta = 'absolute top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-offwhite text-vinho border-0 cursor-pointer hidden sm:grid place-items-center disabled:opacity-30'

  return (
    <>
      <div className="flex gap-2 overflow-x-auto pb-4 [scrollbar-width:none]" role="group" aria-label="Filtrar fotos">
        {FILTROS.map(([id, nome]) => (
          <button key={id} onClick={() => setFiltro(id)} aria-pressed={filtro === id}
            className={'flex-none min-h-[44px] px-5 rounded-full border cursor-pointer text-[15px] ' + (filtro === id ? 'bg-vinho text-offwhite border-vinho' : 'bg-transparent text-vinho border-vinho/40 hover:bg-rosa-pale')}>
            {nome}
          </button>
        ))}
      </div>
      <div className="columns-2 md:columns-3 lg:columns-4 gap-3 lg:gap-4">
        {lista.map((f, i) => (
          <button key={f.n} onClick={() => setAberta(i)} aria-label={'Ampliar: ' + f.alt}
            className="block w-full p-0 mb-3 lg:mb-4 border-0 bg-creme cursor-zoom-in rounded-[18px] overflow-hidden break-inside-avoid focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-vinho">
            <img src={`/portfolio/${f.n}.jpg`} alt={f.alt} loading={i < 8 ? 'eager' : 'lazy'} className="w-full block transition duration-500 hover:scale-[1.04] motion-reduce:transition-none" />
          </button>
        ))}
      </div>

      <dialog ref={dlg} onClose={() => setAberta(null)} aria-label="Foto ampliada"
        onKeyDown={e => { if (e.key === 'ArrowRight') { e.preventDefault(); mover(1) } if (e.key === 'ArrowLeft') { e.preventDefault(); mover(-1) } }}
        className="w-screen h-[100dvh] max-w-none max-h-none m-0 p-0 border-0 bg-vinho-dark text-offwhite">
        {aberta !== null && (
          <>
            <div ref={trilho} onScroll={e => setAberta(Math.max(0, Math.min(lista.length - 1, Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))))}
              className="flex w-full h-full overflow-x-auto snap-x snap-mandatory [scrollbar-width:none]">
              {lista.map((f, i) => (
                <figure key={f.n} className="flex-none w-full h-full snap-center m-0 px-4 sm:px-20 pt-16 pb-5 flex flex-col items-center justify-center gap-3">
                  <img src={`/portfolio/${f.n}.jpg`} alt={f.alt} loading={Math.abs(i - aberta) < 2 ? 'eager' : 'lazy'} className="min-h-0 max-w-full object-contain rounded-[14px]" />
                </figure>
              ))}
            </div>
            <span className="absolute top-5 left-5 text-[15px]">{aberta + 1} de {lista.length}</span>
            <button onClick={() => dlg.current?.close()} className="absolute top-3 right-4 min-h-[44px] px-5 rounded-full bg-lima text-[#2B3A00] font-semibold border-0 cursor-pointer">Fechar</button>
            <button aria-label="Foto anterior" disabled={aberta === 0} onClick={() => mover(-1)} className={seta + ' left-4'}><svg width="12" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 2 2 10l8 8" /></svg></button>
            <button aria-label="Próxima foto" disabled={aberta === lista.length - 1} onClick={() => mover(1)} className={seta + ' right-4'}><svg width="12" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m2 2 8 8-8 8" /></svg></button>
          </>
        )}
      </dialog>
    </>
  )
}
