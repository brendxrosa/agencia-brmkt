import { NextResponse } from 'next/server'
import { supabaseAdmin as admin, usuarioDaEquipe } from '@/lib/servidor'
import { chaveValida } from '@/lib/google'

export async function POST(request: Request) {
  if (!await usuarioDaEquipe(request)) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  try {
    const supabaseAdmin = admin()
    const accessToken = await chaveValida()
    if (!accessToken) return NextResponse.json({ error: 'Google Agenda não conectada' }, { status: 400 })

    const body = await request.json()
    const { action, evento } = body

    if (action === 'criar') {
      const googleEvento = {
        summary: evento.titulo,
        description: evento.descricao || '',
        location: evento.local || '',
        start: evento.dia_todo
          ? { date: evento.data_inicio.split('T')[0] }
          : { dateTime: evento.data_inicio, timeZone: 'America/Bahia' },
        end: evento.dia_todo
          ? { date: (evento.data_fim || evento.data_inicio).split('T')[0] }
          : { dateTime: evento.data_fim || evento.data_inicio, timeZone: 'America/Bahia' },
      }

      const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(googleEvento),
      })

      const data = await res.json()
      if (data.id) {
        if (evento.id) {
          await supabaseAdmin.from('eventos').update({ google_event_id: data.id }).eq('id', evento.id)
        }
        return NextResponse.json({ success: true, googleEventId: data.id, link: data.htmlLink })
      }
      return NextResponse.json({ error: data.error?.message || 'Erro ao criar evento' }, { status: 400 })
    }

    if (action === 'deletar') {
      if (evento.google_event_id) {
        await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(evento.google_event_id)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${accessToken}` },
        })
      }
      return NextResponse.json({ success: true })
    }

    if (action === 'listar') {
      const res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${new Date().toISOString()}&maxResults=50&singleEvents=true&orderBy=startTime`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      )
      const data = await res.json()
      if (!res.ok) return NextResponse.json({ error: data.error?.message || 'O Google recusou o acesso' }, { status: 400 })
      return NextResponse.json({ eventos: data.items || [], total: data.items?.length || 0 })
    }

    return NextResponse.json({ error: 'Ação inválida' }, { status: 400 })
  } catch (err: any) {
    console.error('Google Calendar erro:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
