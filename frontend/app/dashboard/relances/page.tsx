'use client'
import { usePme } from '@/lib/pme-context'
import { useRelancesEnAttente, useValiderRelance, useRefuserRelance } from '@/lib/queries/useRelances'
import { RelanceCard } from '@/components/features/relances/RelanceCard'

export default function RelancesPage() {
  const { pmeId } = usePme()
  const { data: relances = [], isLoading } = useRelancesEnAttente(pmeId)
  const validerMutation = useValiderRelance(pmeId)
  const refuserMutation = useRefuserRelance(pmeId)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">File de validation</h2>
        {relances.length > 0 && (
          <span className="text-sm text-muted-foreground">
            {relances.length} courrier{relances.length > 1 ? 's' : ''} en attente
          </span>
        )}
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Chargement…</p>
      ) : relances.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-4xl mb-3">📬</p>
          <p>Aucun courrier en attente de validation.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {relances.map(r => (
            <RelanceCard
              key={r.id}
              relance={r}
              onValider={(id) => validerMutation.mutateAsync(id)}
              onRefuser={(id) => refuserMutation.mutateAsync(id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
