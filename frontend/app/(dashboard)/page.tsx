'use client'
import { usePme } from '@/lib/pme-context'
import { useFacturesImpayes, useFactureStats } from '@/lib/queries/useFactures'
import { useRelancesEnAttente } from '@/lib/queries/useRelances'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatMontant } from '@/lib/utils'

export default function DashboardPage() {
  const { pmeId, pme } = usePme()
  const { data: factures = [], isLoading: loadFact } = useFacturesImpayes(pmeId)
  const { data: relances = [], isLoading: loadRel } = useRelancesEnAttente(pmeId)
  const { data: stats } = useFactureStats(pmeId)

  const montantTotal = factures.reduce((s, f) => s + f.montant, 0)
  const top5 = [...factures].sort((a, b) => b.jours_retard - a.jours_retard).slice(0, 5)
  const taux = stats?.taux_recouvrement ?? null

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Dashboard</h2>
        {pme && <p className="text-muted-foreground">{pme.nom}</p>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Factures impayées
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{loadFact ? '…' : factures.length}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Montant total en retard
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-destructive">
              {loadFact ? '…' : formatMontant(montantTotal)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Courriers en attente
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-orange-500">
              {loadRel ? '…' : relances.length}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Taux de recouvrement
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-green-600">
              {taux === null ? '…' : `${(taux * 100).toFixed(1)} %`}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Top 5 factures les plus en retard</CardTitle>
        </CardHeader>
        <CardContent>
          {loadFact ? (
            <p className="text-muted-foreground">Chargement…</p>
          ) : top5.length === 0 ? (
            <p className="text-muted-foreground">Aucune facture impayée.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2">Numéro</th>
                  <th className="text-left py-2">Client</th>
                  <th className="text-right py-2">Montant</th>
                  <th className="text-right py-2">Retard (jours)</th>
                </tr>
              </thead>
              <tbody>
                {top5.map(f => (
                  <tr key={f.id} className="border-b last:border-0">
                    <td className="py-2 font-mono text-xs">{f.numero}</td>
                    <td className="py-2">{f.client_nom}</td>
                    <td className="text-right">{formatMontant(f.montant)}</td>
                    <td className="text-right font-medium text-destructive">
                      {f.jours_retard}j
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
