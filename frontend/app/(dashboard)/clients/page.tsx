'use client'
import { usePme } from '@/lib/pme-context'
import { useClients, useTogglePause } from '@/lib/queries/useClients'
import { ClientsTable } from '@/components/features/clients/ClientsTable'

export default function ClientsPage() {
  const { pmeId } = usePme()
  const { data: clients = [], isLoading } = useClients(pmeId)
  const toggleMutation = useTogglePause(pmeId)

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Clients</h2>
      {isLoading ? (
        <p className="text-muted-foreground">Chargement…</p>
      ) : (
        <ClientsTable
          clients={clients}
          onTogglePause={(id) => toggleMutation.mutateAsync(id)}
        />
      )}
    </div>
  )
}
