import type { Metadata } from 'next'
import Acompanhar from '@/components/portfolio/Acompanhar'

export const metadata: Metadata = { title: 'Seu agendamento com Brenda Rosa', robots: { index: false }, manifest: null }

export default function Page({ params }: { params: { codigo: string } }) { return <Acompanhar codigo={params.codigo} /> }
