'use client'
import dynamic from 'next/dynamic'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency, formatDate, cn } from '@/lib/utils'
import { MESES, situacaoPag, somaMes } from '@/lib/pagamentos'
import EditarPagamento from '@/components/financeiro/EditarPagamento'
import GerarMeses from '@/components/financeiro/GerarMeses'
import { Plus, X, DollarSign, AlertCircle, CheckCircle, Clock, TrendingUp } from 'lucide-react'

function FinanceiroPage() {
  const supabase = createClient()
  const [pagamentos, setPagamentos] = useState<any[]>([])
  const [clientes, setClientes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [editando, setEditando] = useState<any>(null) // {} = novo
  const [gerando, setGerando] = useState(false)
  const [filtroCliente, setFiltroCliente] = useState('')
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')
  const [filtroStatus, setFiltroStatus] = useState('todos')
  const [cobrando, setCobrando] = useState<string | null>(null)
  const [userId, setUserId] = useState('')
  const [userName, setUserName] = useState('')
  const [periodo, setPeriodo] = useState('mes')
  const [mesSel, setMesSel] = useState(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bahia' }).slice(0, 7))
  const [nibs, setNibs] = useState<any[]>([])
  const [das, setDas] = useState<any[]>([])
  const [nibsAberto, setNibsAberto] = useState(false)

  async function carregar() {
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      setUserId(user.id)
      const { data: profile } = await supabase.from('profiles').select('nome').eq('id', user.id).single()
      if (profile) setUserName(profile.nome)
    }
    const [{ data: p }, { data: c }] = await Promise.all([
      supabase.from('pagamentos').select('*, clientes(nome, cor, id, email, telefone)').order('vencimento', { ascending: false }),
      supabase.from('clientes').select('id, nome, valor_mensal, dia_vencimento').eq('status', 'ativo').order('nome')
    ])
    setPagamentos(p || [])
    const { data: rm } = await supabase.from('rotinas_mensais').select('*')
    setNibs((rm || []).filter((r: any) => r.rotina === 'nibs'))
    setDas((rm || []).filter((r: any) => r.rotina === 'das'))
    setClientes(c || [])
    setLoading(false)
  }

  useEffect(() => { carregar() }, [])

  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(''), 6000); return () => clearTimeout(t) }, [aviso])

  async function mudar(id: string, dados: any, ok: string) {
    setErro('')
    const { error } = await supabase.from('pagamentos').update(dados).eq('id', id)
    if (error) return setErro('Não consegui salvar: ' + error.message)
    setAviso(ok); carregar()
  }
  const marcarPago = (id: string) => mudar(id, { status: 'pago', data_pagamento: hojeStr }, 'Marcado como pago. A cliente já vê.')
  const reabrir = (id: string) => mudar(id, { status: 'pendente', data_pagamento: null }, 'Pagamento reaberto.')
  const naoRecebi = (p: any) => {
    if (confirm(`Voltar ${p.mes_referencia || 'esse mês'} pra em aberto? A cliente vai ver que o pagamento não foi confirmado.`))
      mudar(p.id, { cliente_informou_em: null }, 'Voltou pra em aberto no portal da cliente.')
  }

  async function excluir(id: string) {
    if (!confirm('Excluir este pagamento?')) return
    await supabase.from('pagamentos').delete().eq('id', id)
    carregar()
  }

  async function enviarCobranca(pagamento: any) {
    if (!pagamento.clientes?.id) return
    setCobrando(pagamento.id)
    const msg = `Olá! 👋 Passando para lembrar que o pagamento referente a *${pagamento.mes_referencia || 'sua mensalidade'}* no valor de *${formatCurrency(pagamento.valor)}* está em aberto. Vencimento: ${formatDate(pagamento.vencimento)}. Qualquer dúvida, estou à disposição! 😊`
    await supabase.from('mensagens').insert({
      cliente_id: pagamento.clientes.id, autor_id: userId,
      autor_nome: userName || 'Agência BR MKT', autor_role: 'admin',
      conteudo: msg, assunto: 'Pagamento / Financeiro', lida: false,
    })
    setCobrando(null)
    alert(`Cobrança enviada para ${pagamento.clientes.nome} via chat! ✅`)
  }

  function chaveMes() { const h = new Date(); return MESES[h.getMonth()] + ' ' + h.getFullYear() }
  function faltandoMes() {
    const mes = chaveMes()
    return clientes.filter(c => (c.valor_mensal || 0) > 0 && !pagamentos.some(p => p.cliente_id === c.id && p.mes_referencia === mes))
  }

  async function gerarPagamentosMes() {
    const hoje = new Date()
    const mes = chaveMes()
    const novos = faltandoMes()
    if (novos.length === 0) return alert('Todas as mensalidades de ' + mes + ' já existem.')
    const pad = (n: number) => String(n).padStart(2, '0')
    const linhas = novos.map(c => ({
      cliente_id: c.id, valor: c.valor_mensal, mes_referencia: mes,
      vencimento: hoje.getFullYear() + '-' + pad(hoje.getMonth() + 1) + '-' + pad(Math.min(c.dia_vencimento || 10, 28)),
      status: 'pendente',
    }))
    await supabase.from('pagamentos').insert(linhas)
    await carregar()
    alert(novos.length + ' mensalidade(s) criada(s) para ' + mes + ', já com o vencimento de cada contrato.')
  }

  // Mensagem pronta, já com o caminho do boleto e dos links no portal
  function cobrarNoWhats(pag: any) {
    let tel = String(pag.clientes?.telefone || '').replace(/\D/g, '')
    if (tel.length === 10 || tel.length === 11) tel = '55' + tel
    const base = process.env.NEXT_PUBLIC_APP_URL || window.location.origin
    const passou = efetivo(pag) === 'atrasado'
    const texto = 'Oi, ' + String(pag.clientes?.nome || '').trim() + '! Tudo bem? Passando pra lembrar da mensalidade de ' + (pag.mes_referencia || 'este mês') + ', de ' + formatCurrency(pag.valor)
      + (passou ? ', que venceu em ' : ', com vencimento em ') + formatDate(pag.vencimento, 'dd/MM') + '.\nO boleto e o link estão no seu portal: ' + base + '/cliente/docs?aba=financeiro\nSe já pagou, é só me avisar por lá mesmo 💛'
    return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(texto)
  }

  async function copiarCobranca(pag: any) {
    const msg = 'Oi, ' + (pag.clientes?.nome || '') + '! Tudo bem? Passando pra lembrar da mensalidade de ' + (pag.mes_referencia || 'este mês') + ', no valor de ' + formatCurrency(pag.valor) + ', com vencimento em ' + formatDate(pag.vencimento) + '. Qualquer dúvida é só me chamar!'
    try { await navigator.clipboard.writeText(msg); alert('Mensagem copiada. É só colar no WhatsApp.') }
    catch { window.prompt('Copie a mensagem:', msg) }
  }

  const hojeStr = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bahia' })
  const efetivo = (p: any): string => situacaoPag(p, hojeStr)
  const ymHoje = hojeStr.slice(0, 7)
  const ini = periodo === 'tudo' ? '0000-00' : periodo === 'prox' ? ymHoje : periodo === '3m' ? somaMes(ymHoje, -2) : periodo === '12m' ? somaMes(ymHoje, -11) : periodo === 'custom' ? mesSel : ymHoje
  const fim = periodo === 'custom' ? mesSel : periodo === 'prox' || periodo === 'tudo' ? '9999-12' : ymHoje
  const noPeriodo = (d: any) => { const m = String(d || '').slice(0, 7); return !!m && m >= ini && m <= fim }
  const rotuloPeriodo = periodo === 'mes' ? 'este mês' : periodo === '3m' ? 'últimos 3 meses' : periodo === '12m' ? 'últimos 12 meses' : periodo === 'prox' ? 'deste mês em diante' : periodo === 'tudo' ? 'todo o período' : 'o mês escolhido'
  const dataRecebido = (p: any) => p.data_pagamento || p.vencimento
  const nibsPagos = nibs.filter(r => r.pago && noPeriodo(r.data_pagamento || (r.mes + '-15')))
  const filtrados = pagamentos
    .filter(p => noPeriodo(p.vencimento) || ['atrasado', 'avisou'].includes(efetivo(p)))
    .filter(p => filtroStatus === 'todos' || efetivo(p) === filtroStatus)
    .filter(p => !filtroCliente || p.cliente_id === filtroCliente)
    .sort((a, b) => String(a.vencimento).localeCompare(String(b.vencimento)) * (periodo === 'prox' ? 1 : -1))
  const totalPendente = pagamentos.filter(p => ['pendente', 'avisou'].includes(efetivo(p)) && noPeriodo(p.vencimento)).reduce((s, p) => s + (p.valor || 0), 0)
  const totalAtrasado = pagamentos.filter(p => efetivo(p) === 'atrasado').reduce((s, p) => s + (p.valor || 0), 0)
  const recebidoClientes = pagamentos.filter(p => p.status === 'pago' && noPeriodo(dataRecebido(p))).reduce((s, p) => s + (p.valor || 0), 0)
  const recebidoNibs = nibsPagos.reduce((s, r) => s + (Number(r.valor) || 0), 0)
  const totalPago = recebidoClientes + recebidoNibs

  // ---- NIBS (gestão interna) ----
  const contratoNibs = nibs.find(r => r.mes === 'config')?.obs || ''
  const mesesNibs = [0, -1, -2, -3, -4, -5].map(n => somaMes(ymHoje, n)).filter(ym => ym >= '2026-09')
  const rowNibs = (ym: string) => nibs.find(r => r.mes === ym) || { mes: ym, valor: 2000, nf_gerada: false, nf_enviada: false, pago: false }
  async function salvarNibs(ym: string, campos: any) {
    const atual = rowNibs(ym)
    const base = { rotina: 'nibs', mes: ym, valor: atual.valor ?? 2000, nf_gerada: !!atual.nf_gerada, nf_enviada: !!atual.nf_enviada, pago: !!atual.pago, data_pagamento: atual.data_pagamento || null }
    const { error } = await supabase.from('rotinas_mensais').upsert({ ...base, ...campos }, { onConflict: 'rotina,mes' })
    if (error) return alert('Não consegui salvar: ' + error.message)
    carregar()
  }
  function alternarNibs(ym: string, campo: 'nf_gerada' | 'nf_enviada' | 'pago') {
    const r: any = rowNibs(ym)
    const novo = !r[campo]
    const extra: any = campo === 'pago' ? { data_pagamento: novo ? hojeStr : null } : {}
    if (campo === 'nf_enviada' && novo) extra.nf_gerada = true
    if (campo === 'pago' && novo) { extra.nf_gerada = true; extra.nf_enviada = true }
    salvarNibs(ym, { [campo]: novo, ...extra })
  }
  function editarValorNibs(ym: string) {
    const r: any = rowNibs(ym)
    const v = window.prompt('Valor da NIBS em ' + ym + ':', String(r.valor ?? 2000))
    if (v === null) return
    const n = Number(v.replace(',', '.'))
    if (!isNaN(n)) salvarNibs(ym, { valor: n })
  }
  const dasPago = (ym: string) => !!das.find(r => r.mes === ym)?.pago
  async function alternarDas(ym: string) {
    const novo = !dasPago(ym)
    const { error } = await supabase.from('rotinas_mensais').upsert({ rotina: 'das', mes: ym, valor: 0, pago: novo, data_pagamento: novo ? hojeStr : null }, { onConflict: 'rotina,mes' })
    if (error) return alert('Não consegui salvar: ' + error.message)
    carregar()
  }
  const EMISSOR = 'https://www.nfse.gov.br/EmissorNacional/Login'
  async function copiarEAbrir(texto: string) {
    try { await navigator.clipboard.writeText(texto) } catch { window.prompt('Copie a descrição da nota:', texto) }
    window.open(EMISSOR, '_blank')
    alert('Descrição copiada. No Emissor Nacional é só colar no campo de descrição do serviço.')
  }
  function gerarNotaNibs(ym: string) {
    const r: any = rowNibs(ym)
    const [a, m] = ym.split('-').map(Number)
    const ant = somaMes(ym, -1)
    const [aa, ma] = ant.split('-').map(Number)
    const p = (n: number) => String(n).padStart(2, '0')
    copiarEAbrir('Serviços de Social Media prestados no período de 21/' + p(ma) + '/' + aa + ' a 21/' + p(m) + '/' + a + '. Valor: ' + formatCurrency(Number(r.valor ?? 2000)) + '.')
  }
  function gerarNotaPag(pag: any) {
    copiarEAbrir('Serviços de gestão de redes sociais e marketing para ' + (pag.clientes?.nome || 'o cliente') + ', referente a ' + (pag.mes_referencia || 'mensalidade') + '. Valor: ' + formatCurrency(pag.valor) + '.')
  }
  function textoRecibo(pag: any) {
    const nomeC = pag.clientes?.nome || 'cliente'
    const pagoEm = formatDate(pag.data_pagamento || pag.vencimento)
    return 'Recebi de ' + nomeC + ' a quantia de ' + formatCurrency(pag.valor) + ', referente a ' + (pag.mes_referencia || 'serviços prestados') + ', em ' + pagoEm + '. Dou plena quitação.'
  }
  function docPag(pag: any, tipo: 'fatura' | 'recibo') {
    const w = window.open('', '_blank')
    if (!w) return alert('O navegador bloqueou a janela. Libere pop-ups para este site.')
    const esc = function (t: any) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;') }
    const ehRecibo = tipo === 'recibo'
    const nomeC = esc(pag.clientes?.nome || 'Cliente')
    const emailC = esc(pag.clientes?.email || '')
    const ref = esc(pag.mes_referencia || '')
    const desc = 'Gestão de redes sociais e marketing' + (pag.mes_referencia ? ' · ' + pag.mes_referencia : '')
    const num = String(pag.id || '').slice(0, 6).toUpperCase()
    const valor = formatCurrency(pag.valor)
    const logo = '<svg viewBox="0 0 533 133" width="250" aria-label="Brenda Rosa Marketing" style="display:block;overflow:visible"><text x="266" y="62" text-anchor="middle" font-family="Instrument Serif, serif" font-size="78" letter-spacing="-2.8" fill="#5A1A2B">BRENDA ROSA</text><circle cx="68" cy="101" r="4.5" fill="#D4F25A" stroke="#5A1A2B" stroke-width="1.5"/><text x="80" y="106" font-family="Bricolage Grotesque, sans-serif" font-size="14" font-weight="600" letter-spacing="4" fill="#5A1A2B">ESTRATÉGIA &amp; IMAGEM</text><g transform="rotate(-5 347 93)" font-family="Herr Von Muellerhoff, cursive" font-size="49" stroke-linejoin="round"><text x="347" y="93" fill="#5A1A2B" stroke="#5A1A2B" stroke-width="9">marketing</text><text x="347" y="93" fill="#F1E6D2" stroke="#F1E6D2" stroke-width="7">marketing</text><text x="347" y="93" fill="#5A1A2B">marketing</text></g></svg>'
    const grao = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.5' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .9 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E\")"
    const css = ':root{--cr:#F1E6D2;--bo:#5A1A2B;--li:#D4F25A;--rq:#B0546E;--sans:Bricolage Grotesque,sans-serif;--serif:Instrument Serif,serif}*{box-sizing:border-box}body{margin:0;background:#BFB09A;font-family:var(--sans);color:var(--bo);-webkit-font-smoothing:antialiased;-webkit-print-color-adjust:exact;print-color-adjust:exact}.wrapz{display:flex;justify-content:center;padding:28px 0}.pg{width:794px;height:1123px;position:relative;overflow:hidden;padding:46px 64px 40px;display:flex;flex-direction:column;background:var(--cr);box-shadow:0 14px 40px rgba(0,0,0,.2)}.pg::after{content:"";position:absolute;inset:0;pointer-events:none;opacity:.075;mix-blend-mode:multiply;background-image:' + grao + ';z-index:30}.pg>*{position:relative;z-index:2}.cap{font-size:8.5px;letter-spacing:.24em;text-transform:uppercase;font-weight:600}.foot{margin-top:auto;display:flex;justify-content:space-between;font-size:8.5px;letter-spacing:.24em;text-transform:uppercase;font-weight:600;padding-top:10px;border-top:.75px solid currentColor}p{font-size:12.5px;line-height:1.65;margin:0;font-weight:350}.row{display:grid;grid-template-columns:150px 1fr;gap:24px;padding:14px 0;border-bottom:.75px solid rgba(90,26,43,.35);align-items:baseline}.row .k{font-size:8.5px;letter-spacing:.24em;text-transform:uppercase;font-weight:600}.row .v{font-size:12.5px;line-height:1.6}table{width:100%;border-collapse:collapse;font-size:12px}td,th{padding:11px 4px;border-bottom:.75px solid rgba(90,26,43,.35);text-align:left;vertical-align:top}th{font-size:8.5px;letter-spacing:.24em;text-transform:uppercase;font-weight:600;border-bottom:.75px solid var(--bo)}.bt{position:fixed;right:16px;top:16px;z-index:50}.bt button{background:#5A1A2B;color:#F1E6D2;border:0;padding:10px 18px;border-radius:10px;font-size:15px;cursor:pointer}@page{size:A4;margin:0}@media print{body{background:none}.wrapz{display:block;padding:0}.pg{box-shadow:none}.bt{display:none}}'
    const emissao = formatDate(hojeStr)
    const pagoEm = formatDate(pag.data_pagamento || pag.vencimento)
    const bloco = function (k: string, v: string) { return '<div style="padding:14px 0"><div class="cap" style="opacity:.7">' + k + '</div><div style="font-size:13px;margin-top:4px">' + v + '</div></div>' }
    const terceira = ehRecibo ? bloco('Pago em', pagoEm) : bloco('Vencimento', formatDate(pag.vencimento))
    const pagamento = ehRecibo
      ? '<div class="row" style="border-top:.75px solid var(--bo)"><span class="k">Situação</span><span class="v">Pago em ' + pagoEm + '. Dou plena quitação.</span></div>'
      : '<div class="row" style="border-top:.75px solid var(--bo)"><span class="k">PIX (CNPJ)</span><span class="v">56.076.817/0001-06</span></div><div class="row"><span class="k">Outras formas</span><span class="v">Boleto ou link de pagamento, enviado por e-mail</span></div>'
    const obs = pag.observacoes ? '<div class="row"><span class="k">Observações</span><span class="v">' + esc(pag.observacoes) + '</span></div>' : ''
    const html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + (ehRecibo ? 'Recibo' : 'Fatura') + ' ' + num + '</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@350;400;600&family=Instrument+Serif:ital@0;1&family=Herr+Von+Muellerhoff&display=swap"><style>' + css + '</style></head><body><div class="bt"><button onclick="window.print()">Imprimir / salvar em PDF</button></div><div class="wrapz"><div class="pg">'
      + '<div style="display:flex;justify-content:space-between;align-items:flex-end;padding-bottom:22px;border-bottom:.75px solid var(--bo)">' + logo + '<div style="text-align:right"><div class="cap" style="opacity:.7">Nº ' + num + '</div><div style="font-family:var(--serif);font-size:64px;line-height:.9;letter-spacing:-.03em;margin-top:6px"><i style="color:var(--rq)">' + (ehRecibo ? 'Recibo' : 'Fatura') + '</i></div></div></div>'
      + '<div style="display:grid;grid-template-columns:repeat(3,1fr);border-bottom:.75px solid rgba(90,26,43,.35)">' + bloco('Emissão', emissao) + bloco('Competência', ref || '-') + terceira + '</div>'
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:36px;margin-top:34px"><div><div class="cap" style="margin-bottom:10px">De</div><div style="border-top:.75px solid var(--bo);padding-top:12px"><p><b style="font-weight:600">Brenda Rosa Nascimento de Jesus</b><br>Brenda Rosa Marketing<br>CNPJ 56.076.817/0001-06<br>Salvador · BA<br>contatobrendarosa@gmail.com<br>(71) 99234-6507</p></div></div>'
      + '<div><div class="cap" style="margin-bottom:10px">Para</div><div style="border-top:.75px solid var(--bo);padding-top:12px"><p><b style="font-weight:600">' + nomeC + '</b>' + (emailC ? '<br>' + emailC : '') + '</p></div></div></div>'
      + '<table style="margin-top:44px"><tr><th>Descrição</th><th style="text-align:center;width:70px">Qtd.</th><th style="text-align:right;width:140px">Valor</th></tr><tr><td>' + esc(desc) + '</td><td style="text-align:center">1</td><td style="text-align:right">' + valor + '</td></tr></table>'
      + '<div style="display:flex;justify-content:flex-end;margin-top:26px"><div style="background:var(--bo);color:var(--cr);border-radius:10px;padding:18px 26px;display:flex;gap:34px;align-items:baseline"><span class="cap">Total</span><span style="font-family:var(--serif);font-size:40px;line-height:1">' + valor + '</span></div></div>'
      + '<div style="margin-top:44px"><div class="cap" style="margin-bottom:10px">' + (ehRecibo ? 'Quitação' : 'Pagamento') + '</div>' + pagamento + obs + '</div>'
      + '<div class="foot"><span>(71) 99234-6507 · contatobrendarosa@gmail.com</span><span>@brendarosa.mkt</span></div></div></div></body></html>'
    w.document.write(html)
    w.document.close()
  }
  function reciboPag(pag: any) { docPag(pag, 'recibo') }
  function faturaPag(pag: any) { docPag(pag, 'fatura') }
  async function alternarFaturaEnviada(pag: any) {
    const { error } = await supabase.from('pagamentos').update({ fatura_enviada: !pag.fatura_enviada }).eq('id', pag.id)
    if (error) return alert('Não consegui salvar: ' + error.message)
    carregar()
  }
  function emailRecibo(pag: any) {
    const email = pag.clientes?.email
    if (!email) return alert('Esse cliente está sem e-mail cadastrado.')
    const assunto = 'Recibo de pagamento · ' + (pag.mes_referencia || 'Brenda Rosa Marketing')
    const corpo = 'Oi, ' + (pag.clientes?.nome || '') + '! Tudo bem?\n\nConfirmando o recebimento do pagamento de ' + formatCurrency(pag.valor) + ' referente a ' + (pag.mes_referencia || 'sua mensalidade') + '. Obrigada! O recibo segue em anexo.\n\nUm abraço,\nBrenda Rosa\nBrenda Rosa Marketing'
    window.location.href = 'mailto:' + email + '?subject=' + encodeURIComponent(assunto) + '&body=' + encodeURIComponent(corpo)
  }
  function definirContratoNibs() {
    const v = window.prompt('Link do contrato da NIBS (Drive):', contratoNibs)
    if (v === null) return
    supabase.from('rotinas_mensais').upsert({ rotina: 'nibs', mes: 'config', obs: v.trim() || null }, { onConflict: 'rotina,mes' }).then(() => carregar())
  }
  function quintoDecimoQuintoUtil(ym: string) {
    const [a, m] = ym.split('-').map(Number)
    let c = 0
    for (let d = 1; d <= 31; d++) {
      const dt = new Date(a, m - 1, d)
      if (dt.getMonth() !== m - 1) break
      const w = dt.getDay()
      if (w !== 0 && w !== 6) { c++; if (c === 15) return a + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0') }
    }
    return ''
  }
  function dicaNibs(ym: string) {
    const r: any = rowNibs(ym)
    if (r.pago) return 'Tudo certo, pago ✓'
    const limNF = ym + '-15'
    const limPag = quintoDecimoQuintoUtil(ym)
    if (!r.nf_gerada) return hojeStr > limNF && ym <= ymHoje ? 'Nota ainda não gerada (o ideal era antes do dia 15)' : 'Gerar a nota nos dias 11 e 12'
    if (!r.nf_enviada) return hojeStr > limNF && ym <= ymHoje ? 'Nota gerada, mas ainda não enviada (ideal antes do dia 15)' : 'Falta enviar a nota (antes do dia 15)'
    return limPag ? 'Aguardando pagamento até ' + formatDate(limPag) + ' (15º dia útil)' : 'Aguardando pagamento'
  }

  const STATUS_CONFIG: Record<string, { label: string; cor: string; icon: any }> = {
    pendente: { label: 'Pendente', cor: 'bg-orange-100 text-orange-700', icon: Clock },
    pago: { label: 'Pago', cor: 'bg-emerald-100 text-emerald-700', icon: CheckCircle },
    avisou: { label: 'Cliente disse que pagou', cor: 'bg-blue-100 text-blue-800', icon: AlertCircle },
    atrasado: { label: 'Atrasado', cor: 'bg-red-100 text-red-700', icon: AlertCircle },
    cancelado: { label: 'Cancelado', cor: 'bg-gray-100 text-gray-600', icon: X },
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Financeiro</h1>
          <p className="text-gray-500 text-sm mt-1">{pagamentos.length} lançamento(s)</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setGerando(true)} className="btn-secondary flex items-center gap-2 text-sm">
            <TrendingUp size={15} /> Gerar meses
          </button>
          <button onClick={() => setEditando({})} className="btn-primary flex items-center gap-2">
            <Plus size={16} /> Novo
          </button>
        </div>
      </div>

      {aviso && <p className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-sm" role="status">{aviso}</p>}
      {erro && <p className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm" role="alert">{erro}</p>}

      {/* Período */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1 bg-creme rounded-xl p-1 w-fit">
          {[['mes','Este mês'],['prox','Próximos'],['3m','3 meses'],['12m','12 meses'],['tudo','Tudo'],['custom','Escolher mês']].map(([v,l]) => (
            <button key={v} onClick={() => setPeriodo(v)}
              className={cn('px-3 py-1.5 rounded-lg text-sm font-medium transition-all',
                periodo === v ? 'bg-papel shadow-card text-vinho' : 'text-gray-500 hover:text-gray-700')}>
              {l}
            </button>
          ))}
        </div>
        {periodo === 'custom' && (
          <input type="month" className="input w-auto" value={mesSel} onChange={e => e.target.value && setMesSel(e.target.value)} />
        )}
        <span className="text-xs text-gray-400">Mostrando {rotuloPeriodo}. Atrasados aparecem sempre.</span>
      </div>

      {/* Cards resumo */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'A receber', valor: totalPendente, cor: 'text-orange-600', bg: 'bg-orange-50' },
          { label: 'Atrasado', valor: totalAtrasado, cor: 'text-red-600', bg: 'bg-red-50' },
          { label: 'Recebido', valor: totalPago, cor: 'text-emerald-600', bg: 'bg-emerald-50' },
        ].map(({ label, valor, cor, bg }) => (
          <div key={label} className={cn('card text-center', bg)}>
            <p className="text-xs text-gray-500 mb-1">{label}</p>
            <p className={cn('text-lg font-bold font-display', cor)}>{formatCurrency(valor)}</p>
          </div>
        ))}
      </div>

      {/* NIBS: gestão interna */}
      <div className="card space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="section-title">NIBS · nota e pagamento</h2>
            <p className="text-xs text-gray-500">Só pra você: emitir a nota (dias 11 e 12), enviar antes do dia 15 e acompanhar o pagamento (até o 15º dia útil).</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setNibsAberto(a => !a)} className="btn-secondary text-sm">{nibsAberto ? 'Recolher' : 'Ver meses'}</button>
            {contratoNibs && <a href={contratoNibs} target="_blank" rel="noreferrer" className="btn-secondary text-sm">Abrir contrato</a>}
            <button onClick={definirContratoNibs} className="btn-ghost text-sm">{contratoNibs ? 'Trocar link do contrato' : 'Colocar link do contrato'}</button>
          </div>
        </div>
        {!nibsAberto && (
          <p className="text-sm text-gray-600">{MESES[Number(ymHoje.slice(5)) - 1]}: {dicaNibs(ymHoje)} · DAS {dasPago(ymHoje) ? 'pago ✓' : 'em aberto'}</p>
        )}
        <div className={nibsAberto ? 'space-y-2' : 'hidden'}>
          {mesesNibs.map((ym, i) => {
            const r: any = rowNibs(ym)
            const [a, m] = ym.split('-').map(Number)
            const Pill = ({ campo, rotulo }: { campo: 'nf_gerada' | 'nf_enviada' | 'pago'; rotulo: string }) => (
              <button onClick={() => alternarNibs(ym, campo)}
                className={cn('text-xs px-2.5 py-1.5 rounded-full border transition-all',
                  r[campo] ? 'bg-lima text-vinho border-vinho/30 font-semibold' : 'bg-papel text-gray-500 border-vinho/15 hover:bg-rosa-pale')}>
                {r[campo] ? '✓ ' : ''}{rotulo}
              </button>
            )
            return (
              <div key={ym} className={cn('flex items-center gap-3 flex-wrap rounded-xl px-3 py-2', i === 0 ? 'bg-creme' : '')}>
                <div className="w-28">
                  <p className="font-semibold text-sm text-vinho">{MESES[m - 1]} {a}</p>
                  <button onClick={() => editarValorNibs(ym)} className="text-xs text-gray-500 hover:underline">{formatCurrency(Number(r.valor ?? 2000))}</button>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <Pill campo="nf_gerada" rotulo="Nota gerada" />
                  <Pill campo="nf_enviada" rotulo="Nota enviada" />
                  <Pill campo="pago" rotulo="Pago" />
                  <button onClick={() => gerarNotaNibs(ym)} className="text-xs px-2.5 py-1.5 rounded-full bg-vinho text-white hover:bg-vinho-light">Gerar nota</button>
                </div>
                <p className="text-xs text-gray-500 flex-1 min-w-40">{dicaNibs(ym)}</p>
              </div>
            )
          })}
        </div>
        <div className={cn('flex items-center gap-3 flex-wrap rounded-xl px-3 py-2 border-t border-vinho/10', !nibsAberto && 'hidden')}>
          <div className="w-28"><p className="font-semibold text-sm text-vinho">DAS do MEI</p><p className="text-xs text-gray-500">vence dia 20</p></div>
          <button onClick={() => alternarDas(ymHoje)}
            className={cn('text-xs px-2.5 py-1.5 rounded-full border transition-all', dasPago(ymHoje) ? 'bg-lima text-vinho border-vinho/30 font-semibold' : 'bg-papel text-gray-500 border-vinho/15 hover:bg-rosa-pale')}>
            {dasPago(ymHoje) ? '✓ ' : ''}DAS de {MESES[Number(ymHoje.slice(5)) - 1]} pago
          </button>
        </div>
      </div>

      {!loading && faltandoMes().length > 0 && (
        <div className="card flex items-center gap-3 border-l-4 border-l-vinho flex-wrap">
          <p className="text-sm text-gray-700 flex-1 min-w-48">
            {faltandoMes().length} cliente(s) ainda sem a mensalidade de {chaveMes()}: {faltandoMes().map(c => c.nome).join(', ')}.
          </p>
          <button onClick={gerarPagamentosMes} className="btn-primary text-sm">Gerar agora</button>
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1 bg-creme rounded-xl p-1 w-fit">
        {[['todos','Todos'],['pendente','Pendentes'],['avisou','Pra confirmar'],['atrasado','Atrasados'],['pago','Pagos']].map(([v,l]) => (
          <button key={v} onClick={() => setFiltroStatus(v)}
            className={cn('px-3 py-1.5 rounded-lg text-sm font-medium transition-all',
              filtroStatus === v ? 'bg-white shadow-card text-vinho' : 'text-gray-500 hover:text-gray-700')}>
            {l}
          </button>
        ))}
      </div>
      <select className="input w-auto" aria-label="Cliente" value={filtroCliente} onChange={e => setFiltroCliente(e.target.value)}>
        <option value="">Todas as clientes</option>
        {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
      </select>
      </div>

      {loading ? (
        <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="card h-16 animate-pulse bg-creme" />)}</div>
      ) : filtrados.length === 0 ? (
        <div className="card text-center py-16">
          <DollarSign size={40} className="mx-auto mb-3 text-gray-300" />
          <p className="text-gray-500">Nenhum lançamento encontrado</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtrados.map(pag => {
            const config = STATUS_CONFIG[efetivo(pag)] || STATUS_CONFIG.pendente
            const Icon = config.icon
            return (
              <div key={pag.id} className="card space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: (pag.clientes?.cor || '#6B0F2A') + '20' }}>
                    <DollarSign size={18} style={{ color: pag.clientes?.cor || '#6B0F2A' }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-800">{pag.clientes?.nome || 'Cliente'}{pag.mes_referencia ? ' · ' + pag.mes_referencia : ''}</p>
                    <p className="text-[13px] text-gray-600">Vence {formatDate(pag.vencimento)}{pag.observacoes && ` · ${pag.observacoes}`}</p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      <span className={cn('badge text-xs flex items-center gap-1', config.cor)}><Icon size={10} /> {config.label}</span>
                      {pag.status !== 'pago' && (
                        <button onClick={() => setEditando(pag)} className={cn('badge text-xs', pag.boleto_arquivo || pag.boleto_link || pag.link_pagamento ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-700')}>
                          {[(pag.boleto_arquivo || pag.boleto_link) && 'Boleto ✓', pag.link_pagamento && 'Link ✓'].filter(Boolean).join(' · ') || 'Sem boleto nem link'}
                        </button>
                      )}
                      <button onClick={() => alternarFaturaEnviada(pag)}
                        className={cn('text-xs px-2 py-0.5 rounded-full border transition-all', pag.fatura_enviada ? 'bg-lima text-vinho border-vinho/30 font-semibold' : 'bg-papel text-gray-500 border-vinho/15 hover:bg-rosa-pale')}>
                        {pag.fatura_enviada ? '✓ Fatura enviada' : 'Fatura não enviada'}
                      </button>
                    </div>
                  </div>
                  <p className="font-bold text-gray-800 flex-shrink-0">{formatCurrency(pag.valor)}</p>
                </div>
                {efetivo(pag) === 'avisou' && (
                  <p className="bg-blue-50 text-blue-900 rounded-xl px-3 py-2 text-sm">Avisou em {formatDate(pag.cliente_informou_em, 'dd/MM')} que já pagou.{' '}
                    {pag.comprovante_url && <a href={pag.comprovante_url} target="_blank" rel="noopener noreferrer" className="underline mr-2">Ver comprovante</a>}
                    <button onClick={() => naoRecebi(pag)} className="underline">Não recebi</button></p>
                )}
                <div className="flex flex-wrap gap-1.5 items-center">
                  {pag.status !== 'pago' && <>
                    <button onClick={() => marcarPago(pag.id)} className="text-xs bg-emerald-700 text-white px-3 py-2 rounded-xl hover:bg-emerald-800 transition-all">{efetivo(pag) === 'avisou' ? 'Confirmar pagamento' : 'Marcar como pago'}</button>
                    <button onClick={() => setEditando(pag)} className="text-xs bg-creme text-gray-700 px-3 py-2 rounded-xl hover:bg-rosa-pale transition-all no-underline">Boleto e links</button>
                    <a href={cobrarNoWhats(pag)} target="_blank" rel="noopener noreferrer" className="text-xs bg-creme text-gray-700 px-3 py-2 rounded-xl hover:bg-rosa-pale transition-all no-underline">Lembrar no WhatsApp</a>
                    <button onClick={() => copiarCobranca(pag)} className="text-xs bg-creme text-gray-700 px-3 py-2 rounded-xl hover:bg-rosa-pale transition-all no-underline">Copiar cobrança</button>
                    <button onClick={() => enviarCobranca(pag)} disabled={cobrando === pag.id} className="text-xs bg-creme text-gray-700 px-3 py-2 rounded-xl hover:bg-rosa-pale transition-all no-underline">Mandar no chat</button>
                    <button onClick={() => faturaPag(pag)} className="text-xs bg-creme text-gray-700 px-3 py-2 rounded-xl hover:bg-rosa-pale transition-all no-underline">Fatura</button>
                  </>}
                  {pag.status === 'pago' && <>
                    <button onClick={() => reciboPag(pag)} className="text-xs bg-creme text-gray-700 px-3 py-2 rounded-xl hover:bg-rosa-pale transition-all no-underline">Recibo</button>
                    <button onClick={() => emailRecibo(pag)} className="text-xs bg-creme text-gray-700 px-3 py-2 rounded-xl hover:bg-rosa-pale transition-all no-underline">E-mail</button>
                    <button onClick={() => setEditando(pag)} className="text-xs bg-creme text-gray-700 px-3 py-2 rounded-xl hover:bg-rosa-pale transition-all no-underline">Editar</button>
                    <button onClick={() => reabrir(pag.id)} className="text-xs bg-creme text-gray-700 px-3 py-2 rounded-xl hover:bg-rosa-pale transition-all no-underline">Reabrir</button>
                  </>}
                  <button onClick={() => gerarNotaPag(pag)} className="text-xs bg-creme text-gray-700 px-3 py-2 rounded-xl hover:bg-rosa-pale transition-all no-underline">Nota</button>
                  <button onClick={() => excluir(pag.id)} aria-label="Excluir lançamento" className="text-gray-400 hover:text-red-600 p-2 ml-auto"><X size={14} /></button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {editando && <EditarPagamento pag={editando} clientes={clientes} onClose={() => setEditando(null)}
        onSalvo={a => { setEditando(null); setAviso(a); carregar() }} />}
      {gerando && <GerarMeses clientes={clientes} pagamentos={pagamentos} onClose={() => setGerando(false)}
        onSalvo={a => { setGerando(false); setAviso(a); setPeriodo('prox'); setFiltroStatus('todos'); carregar() }} />}
    </div>
  )
}

// Só no navegador: montada no servidor, a página guardava o "hoje" do dia da publicação.
export default dynamic(() => Promise.resolve(FinanceiroPage), { ssr: false })
