import PortalShell from '@/components/portal/PortalShell'
import AvisoVisualizacao from '@/components/layout/AvisoVisualizacao'

export default function ClienteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AvisoVisualizacao />
      <PortalShell>
        <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
      </PortalShell>
    </>
  )
}
