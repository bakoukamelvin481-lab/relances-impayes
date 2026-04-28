'use client'
import { useState } from 'react'
import { Switch } from '@/components/ui/switch'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { getRiskColor } from '@/lib/utils'
import type { Client } from '@/lib/queries/useClients'

interface Props {
  clients: Client[]
  onTogglePause: (clientId: number) => Promise<unknown>
}

export function ClientsTable({ clients, onTogglePause }: Props) {
  const [confirmClient, setConfirmClient] = useState<Client | null>(null)
  const [loading, setLoading] = useState(false)

  const riskBadgeClass: Record<string, string> = {
    green: 'bg-green-100 text-green-800',
    orange: 'bg-orange-100 text-orange-800',
    red: 'bg-red-100 text-red-800',
  }

  async function handleConfirmPause() {
    if (!confirmClient) return
    setLoading(true)
    try {
      await onTogglePause(confirmClient.id)
      toast.success(
        confirmClient.en_pause
          ? `${confirmClient.nom} réactivé.`
          : `${confirmClient.nom} mis en pause.`
      )
    } catch {
      toast.error('Erreur lors de la mise en pause.')
    }
    setLoading(false)
    setConfirmClient(null)
  }

  return (
    <>
      <table className="w-full text-sm border rounded-lg overflow-hidden">
        <thead className="bg-slate-100">
          <tr>
            <th className="text-left px-4 py-3">Nom</th>
            <th className="text-left px-4 py-3">Email</th>
            <th className="text-center px-4 py-3">Score risque</th>
            <th className="text-center px-4 py-3">Pause</th>
          </tr>
        </thead>
        <tbody>
          {clients.length === 0 ? (
            <tr>
              <td colSpan={4} className="text-center py-8 text-muted-foreground">
                Aucun client.
              </td>
            </tr>
          ) : clients.map(c => {
            const color = getRiskColor(c.score_risque)
            return (
              <tr key={c.id} className="border-t hover:bg-slate-50">
                <td className="px-4 py-3 font-medium">{c.nom}</td>
                <td className="px-4 py-3 text-muted-foreground">{c.email}</td>
                <td className="px-4 py-3 text-center">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${riskBadgeClass[color]}`}>
                    {c.score_risque.toFixed(2)}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  <Switch
                    checked={c.en_pause}
                    onCheckedChange={() => setConfirmClient(c)}
                  />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <Dialog open={!!confirmClient} onOpenChange={() => setConfirmClient(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmClient?.en_pause ? 'Réactiver' : 'Mettre en pause'} {confirmClient?.nom}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {confirmClient?.en_pause
              ? 'Les relances reprendront automatiquement pour ce client.'
              : "Les relances seront suspendues pour ce client jusqu'à réactivation."}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmClient(null)}>
              Annuler
            </Button>
            <Button onClick={handleConfirmPause} disabled={loading}>
              Confirmer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
