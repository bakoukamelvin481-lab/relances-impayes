'use client'
import { usePme } from '@/lib/pme-context'
import { useFacturesImpayes, useImportCsv } from '@/lib/queries/useFactures'
import { FacturesTable } from '@/components/features/factures/FacturesTable'
import { CsvUpload } from '@/components/features/factures/CsvUpload'

export default function FacturesPage() {
  const { pmeId } = usePme()
  const { data: factures = [], isLoading } = useFacturesImpayes(pmeId)
  const importMutation = useImportCsv(pmeId)

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Factures impayées</h2>
      <CsvUpload
        onImport={(file) => importMutation.mutateAsync(file)}
        loading={importMutation.isPending}
      />
      {isLoading ? (
        <p className="text-muted-foreground">Chargement…</p>
      ) : (
        <FacturesTable factures={factures} />
      )}
    </div>
  )
}
