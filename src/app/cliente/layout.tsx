import { createClient } from '@/lib/supabase/server'
import ClienteNav from '@/components/layout/ClienteNav'
import AvisoVisualizacao from '@/components/layout/AvisoVisualizacao'

export default async function ClienteLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  const profile = user ? await supabase
    .from('profiles')
    .select('*, clientes(*)')
    .eq('id', user.id)
    .single()
    .then(r => r.data) : null

  return (
    <div className="min-h-screen bg-offwhite">
      <AvisoVisualizacao />
      <ClienteNav profile={profile} />
      <main className="max-w-4xl mx-auto px-4 py-6">
        {children}
      </main>
    </div>
  )
}
