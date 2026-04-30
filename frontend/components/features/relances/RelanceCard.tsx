'use client'
import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { formatMontant } from '@/lib/utils'
import type { Relance } from '@/lib/queries/useRelances'

const CANAL_LABELS: Record<string, string> = {
  email: 'Email',
  sms: 'SMS',
  courrier: 'Courrier AR',
}

interface Props {
  relance: Relance
  onValider: (id: number) => Promise<unknown>
  onRefuser: (id: number) => Promise<unknown>
}

export function RelanceCard({ relance, onValider, onRefuser }: Props) {
  const [action, setAction] = useState<'valider' | 'refuser' | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleConfirm() {
    if (!action) return
    setLoading(true)
    try {
      if (action === 'valider') {
        await onValider(relance.id)
        toast.success('Courrier AR envoyé.')
      } else {
        await onRefuser(relance.id)
        toast.info('Relance refusée.')
      }
    } catch {
      toast.error("Erreur lors de l'action.")
    }
    setLoading(false)
    setAction(null)
  }

  return (
    <>
      <Card data-testid="relance-card">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">{relance.client_nom} — Étape {relance.etape}</CardTitle>
              <p className="text-sm text-muted-foreground">{formatMontant(relance.montant)}</p>
            </div>
            <Badge variant="outline">{CANAL_LABELS[relance.canal]}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {relance.contenu && (
            <p className="text-sm text-muted-foreground line-clamp-3 bg-slate-50 p-3 rounded">
              {relance.contenu}
            </p>
          )}
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setAction('valider')}>
              ✅ Valider et envoyer
            </Button>
            <Button size="sm" variant="outline" onClick={() => setAction('refuser')}>
              ❌ Refuser
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!action} onOpenChange={() => setAction(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {action === 'valider' ? "Confirmer l'envoi" : 'Refuser la relance'}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {action === 'valider'
              ? 'Le courrier AR sera envoyé au client. Cette action est irréversible.'
              : 'La relance sera annulée. Elle ne sera pas envoyée.'}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAction(null)}>
              Annuler
            </Button>
            <Button
              variant={action === 'refuser' ? 'destructive' : 'default'}
              onClick={handleConfirm}
              disabled={loading}
            >
              Confirmer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
