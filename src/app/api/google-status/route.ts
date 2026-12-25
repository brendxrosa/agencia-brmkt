import { NextResponse } from 'next/server'
import { usuarioDaEquipe } from '@/lib/servidor'
import { googleConectado } from '@/lib/google'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  if (!await usuarioDaEquipe(request)) return NextResponse.json({ conectado: false })
  return NextResponse.json({ conectado: await googleConectado().catch(() => false) })
}
