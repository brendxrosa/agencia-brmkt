// Identidade visual de cada cliente no portal.
// As cores do Tailwind (vinho, rosa, creme...) são variáveis; aqui cada cliente troca os valores.
// Cliente sem identidade cadastrada usa um tema montado a partir da cor dela (clientes.cor).

type Cores = {
  vinho: string; vinhoDark: string; vinhoLight: string   // cor principal (botões, títulos)
  rosa: string; rosaLight: string; rosaPale: string      // cor de destaque
  offwhite: string; creme: string; papel: string         // fundo, fundo secundário, cartão
  lima: string; tinta: string                            // botão especial e o texto dele
}

export type Tema = {
  cores: Cores
  capa: string          // fundo da capa
  capaTexto: string
  display: string       // fonte de título
  body: string
  tituloItalico: boolean
  escalaTitulo: number  // fontes manuscritas precisam ser maiores
}

const COLIBRI: Tema = {
  cores: {
    vinho: '#306E87', vinhoDark: '#24566A', vinhoLight: '#4C879E',
    rosa: '#C9463B', rosaLight: '#E06155', rosaPale: '#FBDDD8',
    offwhite: '#F0F5EE', creme: '#DDE8DA', papel: '#FFFFFF',
    lima: '#F6B959', tinta: '#3D2A06',
  },
  capa: 'linear-gradient(120deg,#CFDDCB 0%,#F3D9B0 55%,#E06155 100%)',
  capaTexto: '#24566A',
  display: "'Caveat', cursive", body: "'Quicksand', system-ui, sans-serif",
  tituloItalico: false, escalaTitulo: 1.15,
}

// A fonte de título do brandbook (Maleah) não existe no Google Fonts; até ter o arquivo, Instrument Serif.
const ANA_PAULA: Tema = {
  cores: {
    vinho: '#575852', vinhoDark: '#3F403B', vinhoLight: '#7E8073',
    rosa: '#5F7040', rosaLight: '#7E8073', rosaPale: '#E6E3D6',
    offwhite: '#F3F0E6', creme: '#E3DED1', papel: '#FFFCF2',
    lima: '#5F7040', tinta: '#FFFCF2',
  },
  capa: 'linear-gradient(120deg,#FFFCF2 0%,#C8C2B7 55%,#7E8073 100%)',
  capaTexto: '#3F403B',
  display: "'Instrument Serif', Georgia, serif", body: "'Poppins', system-ui, sans-serif",
  tituloItalico: true, escalaTitulo: 1,
}

function rgb(hex: string): [number, number, number] {
  const h = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : '5A1A2B'
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
}

function misturar(a: string, b: string, quantoB: number) {
  const A = rgb(a), B = rgb(b)
  return '#' + A.map((v, i) => Math.round(v * (1 - quantoB) + B[i] * quantoB).toString(16).padStart(2, '0')).join('')
}

function luminancia(hex: string) {
  const [r, g, b] = rgb(hex).map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function temaDaCor(corOriginal?: string | null): Tema {
  let cor = corOriginal && /^#[0-9a-f]{6}$/i.test(corOriginal) ? corOriginal : '#5A1A2B'
  // Escurece até o texto branco em cima dela ficar legível
  while (1.05 / (luminancia(cor) + 0.05) < 4.5) cor = misturar(cor, '#000000', 0.1)
  return {
    cores: {
      vinho: cor, vinhoDark: misturar(cor, '#000000', 0.25), vinhoLight: misturar(cor, '#FFFFFF', 0.2),
      rosa: cor, rosaLight: misturar(cor, '#FFFFFF', 0.3), rosaPale: misturar(cor, '#FFFFFF', 0.85),
      offwhite: misturar(cor, '#FFFFFF', 0.94), creme: misturar(cor, '#FFFFFF', 0.88), papel: '#FFFFFF',
      lima: '#D4F25A', tinta: '#2B3A00',
    },
    capa: `linear-gradient(120deg,${misturar(cor, '#FFFFFF', 0.85)} 0%,${misturar(cor, '#FFFFFF', 0.6)} 55%,${cor} 100%)`,
    capaTexto: misturar(cor, '#000000', 0.25),
    display: "'Instrument Serif', Georgia, serif", body: "'Bricolage Grotesque', system-ui, sans-serif",
    tituloItalico: true, escalaTitulo: 1,
  }
}

export function temaDoCliente(cliente?: { nome?: string | null; cor?: string | null } | null): Tema {
  const nome = (cliente?.nome || '').toLowerCase()
  if (nome.includes('colibri')) return COLIBRI
  if (nome.includes('ana paula')) return ANA_PAULA
  return temaDaCor(cliente?.cor)
}

// Variáveis de CSS pra colocar no container do portal
export function variaveisDoTema(t: Tema): Record<string, string> {
  const n = (h: string) => rgb(h).join(' ')
  const c = t.cores
  return {
    '--c-vinho': n(c.vinho), '--c-vinho-dark': n(c.vinhoDark), '--c-vinho-light': n(c.vinhoLight),
    '--c-rosa': n(c.rosa), '--c-rosa-light': n(c.rosaLight), '--c-rosa-pale': n(c.rosaPale),
    '--c-offwhite': n(c.offwhite), '--c-creme': n(c.creme), '--c-papel': n(c.papel),
    '--c-lima': n(c.lima), '--c-lima-texto': n(c.tinta),
    '--f-display': t.display, '--f-body': t.body,
    '--titulo-estilo': t.tituloItalico ? 'italic' : 'normal',
    '--capa': t.capa, '--capa-texto': t.capaTexto, '--escala-titulo': String(t.escalaTitulo),
  }
}
