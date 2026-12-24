'use client'
// "Ver portal da cliente": a agência escolhe uma cliente e vê o portal como ela vê.
// A escolha fica guardada neste navegador. Clientes de verdade sempre veem o próprio portal.
export const PORTAL_KEY = 'portal_cliente_id'

export function escolherClienteDoPortal(id: string) {
  localStorage.setItem(PORTAL_KEY, id)
}

export function clienteEscolhido(): string | null {
  return typeof window !== 'undefined' ? localStorage.getItem(PORTAL_KEY) : null
}

// Recebe o profile (com role e cliente_id) e devolve de qual cliente o portal deve mostrar os dados
export function clienteDoPortal(profile: { cliente_id?: string | null; role?: string | null } | null): string | null {
  if (profile && ['admin', 'equipe'].includes(profile.role || '')) return clienteEscolhido() || profile.cliente_id || null
  return profile?.cliente_id || null
}
