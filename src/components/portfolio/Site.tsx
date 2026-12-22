'use client'

import { useEffect, useState } from 'react'
import Galeria from '@/components/portfolio/Galeria'
import Comparador from '@/components/portfolio/Comparador'
import Agendar from '@/components/portfolio/Agendar'
import { EMAIL, HORA_EXTRA, SERVICOS, TELEFONE, WHATSAPP, reais } from '@/lib/portfolio'

const ABAS = [
  { id: 'inicio', nome: 'Início' },
  { id: 'galeria', nome: 'Galeria' },
  { id: 'valores', nome: 'Valores' },
  { id: 'como-funciona', nome: 'Como funciona' },
  { id: 'agendar', nome: 'Agendar' },
]

export const btnLima = 'inline-flex items-center justify-center min-h-[48px] rounded-full bg-lima text-[#2B3A00] font-semibold px-7 py-3 border-0 cursor-pointer no-underline transition hover:brightness-95 active:scale-[.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current'
const titulo = 'font-display text-[44px] sm:text-[60px] leading-[1] text-vinho m-0'
const faixa = 'px-5 sm:px-8 lg:px-14 max-w-[1320px] mx-auto w-full'

const PASSOS = [
  ['Escolha o serviço', 'Veja a tabela e diga quantas horas precisa. O valor aparece na hora.'],
  ['Escolha dia e horário', 'A agenda mostra o que está livre e o que está ocupado.'],
  ['Envie o pedido', 'Com seu nome, telefone e o endereço do trabalho.'],
  ['Pague o sinal por Pix', '30% do valor, ou o total se preferir.'],
  ['Receba a confirmação', 'Eu confiro o pedido e falo com você no seu telefone.'],
]
const REGRAS = [
  ['Sinal de 30%', 'Garante a data e dá direito a uma remarcação. A partir da segunda remarcação, o sinal é cobrado de novo.'],
  ['Desmarcar', 'Avise com pelo menos 48 horas úteis de antecedência.'],
  ['Deslocamento', 'Já incluso para Salvador e Lauro de Freitas.'],
  ['Hora adicional', `Passou da carga horária combinada, são ${reais(HORA_EXTRA)} por hora.`],
  ['Feiras, workshops e editoriais', 'Têm valor à parte. Me chama para combinar os detalhes.'],
]
const MARCAS = ['Omnia Sunglasses', 'Elcimar Badu', 'Palazzo Villas', 'Karen Castor', 'Márcia Neves']
const TRAJETORIA = [
  ['2012', 'Semifinalista do Miss Brasil Infantil'],
  ['2015', 'Agenciada pela One Models'],
  ['2020', 'Semifinalista do concurso Beleza Black'],
]

export default function Site() {
  const [aba, setAba] = useState('inicio')
  const [servico, setServico] = useState(SERVICOS[0].id)

  useEffect(() => {
    const ler = () => {
      const h = window.location.hash.slice(1)
      setAba(ABAS.some(a => a.id === h) ? h : 'inicio')
    }
    ler()
    window.addEventListener('hashchange', ler)
    return () => window.removeEventListener('hashchange', ler)
  }, [])

  function ir(id: string) {
    window.history.pushState(null, '', '#' + id)
    setAba(id)
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }
  useEffect(() => {
    const voltar = () => setAba(ABAS.some(a => a.id === window.location.hash.slice(1)) ? window.location.hash.slice(1) : 'inicio')
    window.addEventListener('popstate', voltar)
    return () => window.removeEventListener('popstate', voltar)
  }, [])

  useEffect(() => { document.getElementById('aba-' + aba)?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'instant' as ScrollBehavior }) }, [aba])

  return (
    <div className="min-h-screen bg-offwhite text-tinta font-body flex flex-col overflow-x-clip">
      <header className="sticky top-0 z-30 bg-vinho text-offwhite">
        <div className="px-5 sm:px-8 lg:px-14 max-w-[1320px] mx-auto flex flex-wrap items-center justify-between gap-x-6">
          <button onClick={() => ir('inicio')} className="font-display text-[26px] leading-none py-3.5 bg-transparent border-0 text-offwhite cursor-pointer">Brenda Rosa</button>
          <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer" className="lg:order-3 text-sm text-offwhite underline underline-offset-4 py-3">WhatsApp</a>
          <nav aria-label="Seções" className="w-[calc(100%+40px)] sm:w-full lg:w-auto -mx-5 px-2.5 sm:mx-0 sm:px-0 flex sm:gap-1 overflow-x-auto pb-2.5 lg:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {ABAS.map(a => (
              <button key={a.id} id={'aba-' + a.id} onClick={() => ir(a.id)} aria-current={aba === a.id ? 'page' : undefined}
                className={'flex-none min-h-[44px] px-[7px] min-[400px]:px-2.5 sm:px-3.5 rounded-full border-0 cursor-pointer text-[14px] sm:text-[15px] transition ' +
                  (aba === a.id ? 'bg-lima text-[#2B3A00] font-semibold' : 'bg-transparent text-offwhite hover:bg-white/10')}>
                {a.nome}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {aba === 'inicio' && <Inicio ir={ir} />}

        {aba === 'galeria' && (
          <section className={faixa + ' py-10 lg:py-16'}>
            <h1 className={titulo}>Galeria</h1>
            <p className="max-w-[56ch] mt-3 mb-7 text-[17px]">Trabalhos de beleza, noiva e moda. Toque em uma foto para ver grande.</p>
            <Galeria />
          </section>
        )}

        {aba === 'valores' && (
          <section className={faixa + ' py-10 lg:py-16 grid lg:grid-cols-[1fr_1.6fr] gap-8 lg:gap-16'}>
            <div>
              <h1 className={titulo}>Valores</h1>
              <p className="mt-3 text-[17px] max-w-[44ch]">Toque no serviço para já levar ele para o agendamento. O deslocamento em Salvador e Lauro de Freitas está incluso.</p>
              <img src="/portfolio/12.jpg" alt="Brenda de perfil, com brincos dourados e maquiagem em tons terrosos" className="hidden lg:block mt-8 w-full max-h-[460px] object-cover object-top rounded-[28px]" />
            </div>
            <div>
              <ul className="list-none p-0 m-0 border-t border-vinho/25">
                {SERVICOS.map(s => (
                  <li key={s.id} className="border-b border-vinho/25">
                    <button onClick={() => { setServico(s.id); ir('agendar') }}
                      className="group w-full text-left bg-transparent border-0 cursor-pointer py-5 px-2 sm:px-4 flex items-center justify-between gap-4 transition hover:bg-vinho hover:text-offwhite focus-visible:bg-vinho focus-visible:text-offwhite">
                      <span>
                        <span className="block font-display text-[25px] sm:text-[30px] leading-tight">{s.nome}</span>
                        <span className="block text-[15px] opacity-80 mt-1">{s.detalhe}</span>
                      </span>
                      <span className="font-display text-[27px] sm:text-[34px] whitespace-nowrap">{reais(s.preco).replace(',00', '')}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-[15px]">Hora adicional: {reais(HORA_EXTRA)}. Feiras, workshops e editoriais têm valor à parte: <a className="text-vinho underline" href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer">me chama no WhatsApp</a>.</p>
            </div>
          </section>
        )}

        {aba === 'como-funciona' && (
          <>
            <section className={faixa + ' py-10 lg:py-16'}>
              <h1 className={titulo}>Como funciona</h1>
              <ol className="list-none p-0 mt-8 mb-9 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-5">
                {PASSOS.map(([t, d], i) => (
                  <li key={t} className="border-t-2 border-vinho pt-4">
                    <span className="font-display text-[44px] leading-none text-rosa">{i + 1}</span>
                    <h2 className="text-[18px] font-semibold text-vinho mt-2 mb-1">{t}</h2>
                    <p className="m-0 text-[16px] leading-relaxed">{d}</p>
                  </li>
                ))}
              </ol>
              <button onClick={() => ir('agendar')} className={btnLima + ' !bg-vinho !text-offwhite'}>Ver horários livres</button>
            </section>
            <section className="bg-rosa-pale">
              <div className={faixa + ' py-10 lg:py-16 grid lg:grid-cols-[1fr_2fr] gap-6 lg:gap-16'}>
                <h2 className="font-display text-[38px] leading-none text-vinho m-0">Combinados</h2>
                <dl className="m-0 grid sm:grid-cols-2 gap-x-10 gap-y-6">
                  {REGRAS.map(([t, d]) => <div key={t}><dt className="font-semibold text-vinho text-[18px]">{t}</dt><dd className="m-0 mt-1 leading-relaxed">{d}</dd></div>)}
                </dl>
              </div>
            </section>
          </>
        )}

        {/* Fica montada para não perder o que a pessoa já preencheu ao trocar de aba */}
        <section hidden={aba !== 'agendar'} className={faixa + ' py-10 lg:py-16'}>
          <h1 className={titulo}>Agendar</h1>
          <Agendar visivel={aba === 'agendar'} servicoId={servico} setServicoId={setServico} verRegras={() => ir('como-funciona')} />
        </section>
      </main>

      <footer className="bg-vinho-dark text-offwhite">
        <div className={faixa + ' py-9 flex flex-wrap gap-x-10 gap-y-3 items-baseline justify-between'}>
          <span className="font-display text-[28px]">Vamos trabalhar juntos?</span>
          <div className="flex flex-wrap gap-x-7 gap-y-1 text-[15px]">
            <a className="text-offwhite py-2" href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer">{TELEFONE}</a>
            <a className="text-offwhite py-2" href={`mailto:${EMAIL}`}>{EMAIL}</a>
            <a className="text-offwhite py-2" href="https://www.instagram.com/brendxrosa" target="_blank" rel="noreferrer">@brendxrosa</a>
          </div>
        </div>
      </footer>
    </div>
  )
}

function Inicio({ ir }: { ir: (id: string) => void }) {
  return (
    <>
      <section className="bg-vinho text-offwhite relative overflow-hidden">
        <div className="max-w-[1320px] mx-auto grid md:grid-cols-[1.05fr_1fr] md:min-h-[min(760px,calc(100vh-68px))]">
          <div className="px-5 sm:px-8 lg:px-14 pt-9 pb-8 md:py-14 flex flex-col justify-center relative z-10">
            <h1 className="font-display m-0 text-[clamp(76px,13vw,176px)] leading-[.82]">Brenda<br /><span className="italic">Rosa</span></h1>
            <p className="text-[19px] sm:text-[21px] mt-7 mb-8 max-w-[30ch] leading-snug">Modelo comercial e beauty em Salvador e Lauro de Freitas.</p>
            <div className="flex flex-wrap gap-3">
              <button onClick={() => ir('agendar')} className={btnLima + ' max-sm:!px-4'}>Ver horários livres</button>
              <button onClick={() => ir('galeria')} className="min-h-[48px] rounded-full border border-offwhite/60 bg-transparent text-offwhite px-4 sm:px-7 py-3 cursor-pointer hover:bg-white/10">Abrir a galeria</button>
            </div>
          </div>
          <div className="relative min-h-[118vw] sm:min-h-[90vw] md:min-h-0">
            <img src="/portfolio/30.jpg" alt="Brenda Rosa olhando para a câmera, com maquiagem esfumada, brincos dourados e blazer preto" className="absolute inset-0 w-full h-full object-cover object-[50%_18%] md:rounded-bl-[46%]" />
          </div>
        </div>
      </section>

      <section className={faixa + ' py-12 lg:py-20 grid lg:grid-cols-[1.2fr_1fr] gap-10 lg:gap-20'}>
        <div>
          <h2 className={titulo}>Sobre mim</h2>
          <p className="text-[18px] leading-relaxed max-w-[58ch] mt-5">Moro em Lauro de Freitas e atuo como modelo em Salvador e região. Construí uma carreira voltada para moda comercial e beleza, em ensaios e campanhas, e também tenho experiência em workshops, lives, cursos VIP e aulas em grupo.</p>
          <h3 className="text-[17px] font-semibold text-vinho mt-8 mb-2">Já trabalhei com</h3>
          <p className="font-display text-[28px] sm:text-[34px] leading-[1.2] text-vinho m-0">{MARCAS.join(', ')} e outros.</p>
        </div>
        <ol className="list-none p-0 m-0 self-end">
          {TRAJETORIA.map(([ano, t]) => (
            <li key={ano} className="flex items-baseline gap-5 border-t border-vinho/25 py-4">
              <span className="font-display text-[42px] leading-none text-rosa w-[96px] flex-none">{ano}</span><span className="text-[17px]">{t}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-rosa-pale">
        <div className={faixa + ' py-12 lg:py-20 grid md:grid-cols-2 gap-8 lg:gap-16 items-center'}>
          <Comparador />
          <div>
            <h2 className={titulo}>Com e sem maquiagem</h2>
            <p className="text-[18px] leading-relaxed max-w-[46ch] mt-5">Arraste para comparar. Para você planejar a produção: minha pele é mista, com algumas marquinhas de acne e cravos.</p>
          </div>
        </div>
      </section>

      <section className="py-12 lg:py-20">
        <div className={faixa + ' flex flex-wrap items-end justify-between gap-4 mb-6'}>
          <h2 className={titulo}>Trabalhos</h2>
          <button onClick={() => ir('galeria')} className="bg-transparent border-0 text-vinho underline underline-offset-4 cursor-pointer min-h-[44px] text-[16px]">Ver as 30 fotos</button>
        </div>
        <div className="flex gap-3 overflow-x-auto snap-x px-5 sm:px-8 lg:px-14 pb-3">
          {[6, 25, 11, 5, 26, 16, 23, 24].map(n => (
            <button key={n} onClick={() => ir('galeria')} aria-label="Abrir a galeria" className="flex-none snap-start p-0 border-0 bg-transparent cursor-pointer">
              <img src={`/portfolio/${n}.jpg`} alt="" loading="lazy" className="h-[340px] sm:h-[440px] w-[230px] sm:w-[300px] object-cover rounded-[22px]" />
            </button>
          ))}
        </div>
      </section>
    </>
  )
}
