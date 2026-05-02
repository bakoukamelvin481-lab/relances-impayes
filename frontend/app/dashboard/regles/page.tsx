'use client'
import { usePme } from '@/lib/pme-context'
import { useRegles, useCreateRegle, useDeleteRegle } from '@/lib/queries/useRegles'
import { ReglesTable } from '@/components/features/regles/ReglesTable'
import { RegleForm } from '@/components/features/regles/RegleForm'

export default function ReglesPage() {
  const { pmeId } = usePme()
  const { data: regles = [], isLoading } = useRegles(pmeId)
  const createMutation = useCreateRegle(pmeId)
  const deleteMutation = useDeleteRegle(pmeId)

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Règles de relance</h2>
      <RegleForm
        onSubmit={(r) => createMutation.mutateAsync(r)}
        loading={createMutation.isPending}
      />
      {isLoading ? (
        <p className="text-muted-foreground">Chargement…</p>
      ) : (
        <ReglesTable
          regles={regles}
          onDelete={(id) => deleteMutation.mutateAsync(id)}
        />
      )}
    </div>
  )
}
