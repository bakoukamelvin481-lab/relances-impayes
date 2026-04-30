'use client'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { formatMontant } from '@/lib/utils'
import type { Facture } from '@/lib/queries/useFactures'

const STATUT_LABELS: Record<string, string> = {
  impayee: 'Impayée',
  partiellement_payee: 'Partiel',
  payee: 'Payée',
  en_litige: 'En litige',
}

const STATUT_VARIANTS: Record<string, 'destructive' | 'secondary' | 'outline' | 'default'> = {
  impayee: 'destructive',
  partiellement_payee: 'secondary',
  payee: 'default',
  en_litige: 'outline',
}

type SortKey = 'jours_retard' | 'montant' | 'numero'

interface Props {
  factures: Facture[]
}

export function FacturesTable({ factures }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('jours_retard')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [filterStatut, setFilterStatut] = useState<string>('all')

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  const filtered = factures.filter(f => filterStatut === 'all' || f.statut === filterStatut)
  const sorted = [...filtered].sort((a, b) => {
    const mul = sortDir === 'asc' ? 1 : -1
    if (sortKey === 'numero') return mul * a.numero.localeCompare(b.numero)
    return mul * (a[sortKey] - b[sortKey])
  })

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {['all', 'impayee', 'partiellement_payee', 'en_litige'].map(s => (
          <button
            key={s}
            onClick={() => setFilterStatut(s)}
            className={`px-3 py-1 rounded-full text-xs border transition-colors ${
              filterStatut === s ? 'bg-slate-900 text-white' : 'hover:bg-slate-100'
            }`}
          >
            {s === 'all' ? 'Tous' : STATUT_LABELS[s]}
          </button>
        ))}
      </div>

      <table className="w-full text-sm border rounded-lg overflow-hidden">
        <thead className="bg-slate-100">
          <tr>
            <th
              className="text-left px-4 py-3 cursor-pointer select-none"
              onClick={() => toggleSort('numero')}
            >
              Numéro {sortKey === 'numero' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
            </th>
            <th className="text-left px-4 py-3">Client</th>
            <th
              className="text-right px-4 py-3 cursor-pointer select-none"
              onClick={() => toggleSort('montant')}
            >
              Montant {sortKey === 'montant' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
            </th>
            <th
              className="text-right px-4 py-3 cursor-pointer select-none"
              onClick={() => toggleSort('jours_retard')}
            >
              Retard {sortKey === 'jours_retard' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
            </th>
            <th className="text-left px-4 py-3">Statut</th>
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 ? (
            <tr>
              <td colSpan={5} className="text-center py-8 text-muted-foreground">
                Aucune facture.
              </td>
            </tr>
          ) : sorted.map(f => (
            <tr key={f.id} className="border-t hover:bg-slate-50">
              <td className="px-4 py-3 font-mono text-xs">{f.numero}</td>
              <td className="px-4 py-3">{f.client_nom}</td>
              <td className="px-4 py-3 text-right">{formatMontant(f.montant)}</td>
              <td className="px-4 py-3 text-right font-medium text-destructive">
                {f.jours_retard}j
              </td>
              <td className="px-4 py-3">
                <Badge variant={STATUT_VARIANTS[f.statut]}>
                  {STATUT_LABELS[f.statut]}
                </Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
