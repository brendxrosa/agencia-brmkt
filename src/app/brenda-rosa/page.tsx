import type { Metadata } from 'next'
import Site from '@/components/portfolio/Site'

export const metadata: Metadata = {
  metadataBase: new URL('https://agencia-brmkt.vercel.app'),
  title: 'Brenda Rosa, modelo comercial e beauty',
  description: 'Portfólio, valores e agendamento de Brenda Rosa, modelo comercial e beauty em Salvador e Lauro de Freitas.',
  manifest: null,
  openGraph: {
    title: 'Brenda Rosa, modelo comercial e beauty',
    description: 'Veja a galeria, os valores e agende pelo site.',
    images: ['/portfolio/30.jpg'],
    locale: 'pt_BR', type: 'website',
  },
}

export default function Page() { return <Site /> }
