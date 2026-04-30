'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import type { Regle } from '@/lib/queries/useRegles'

const CANAL_LABELS: Record<string, string> = {
  email: 'Email',
  sms: 'SMS',
  courrier: 'Courrier AR',
}

interface Props {
  regles: Regle[]
  onDelete: (id: number) => Promise<unknown>
}

export function ReglesTable({ regles, onDelete }: Props) {
  const [confirmId, setConfirmId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleDelete() {
    if (!confirmId) return
    setLoading(true)
    try {
      await onDelete(confirmId)
      toast.success('Règle supprimée.')
    } catch {
      toast.error('Erreur lors de la suppression.')
    }
    setLoading(false)
    setConfirmId(null)
  }

  const sorted = [...regles].sort((a, b) => a.etape - b.etape)

  return (
    <>
      <table className="w-full text-sm border rounded-lg overflow-hidden">
        <thead className="bg-slate-100">
          <tr>
            <th className="text-left px-4 py-3">Étape</th>
            <th className="text-left px-4 py-3">Délai (jours)</th>
            <th className="text-left px-4 py-3">Canal</th>
            <th className="text-center px-4 py-3">Validation requise</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 ? (
            <tr>
              <td colSpan={5} className="text-center py-8 text-muted-foreground">
                Aucune règle configurée.
              </td>
            </tr>
          ) : sorted.map(r => (
            <tr key={r.id} className="border-t hover:bg-slate-50">
              <td className="px-4 py-3 font-medium">Étape {r.etape}</td>
              <td className="px-4 py-3">J+{r.delai_jours}</td>
              <td className="px-4 py-3">
                <Badge variant="secondary">{CANAL_LABELS[r.canal]}</Badge>
              </td>
              <td className="px-4 py-3 text-center">
                {r.validation_requise ? '✅' : '—'}
              </td>
              <td className="px-4 py-3 text-right">
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setConfirmId(r.id)}
                >
                  Supprimer
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <Dialog open={!!confirmId} onOpenChange={() => setConfirmId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Supprimer la règle</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Cette règle sera définitivement supprimée.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmId(null)}>
              Annuler
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={loading}>
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
