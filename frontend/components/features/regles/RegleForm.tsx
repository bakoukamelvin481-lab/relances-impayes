'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select'
import { toast } from 'sonner'
import type { RegleCreate } from '@/lib/queries/useRegles'

interface Props {
  onSubmit: (regle: RegleCreate) => Promise<unknown>
  loading: boolean
}

export function RegleForm({ onSubmit, loading }: Props) {
  const [etape, setEtape] = useState('')
  const [delai, setDelai] = useState('')
  const [canal, setCanal] = useState<'email' | 'sms' | 'courrier'>('email')
  const [validation, setValidation] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!etape || !delai) {
      setError('Tous les champs sont requis.')
      return
    }
    try {
      await onSubmit({
        etape: Number(etape),
        delai_jours: Number(delai),
        canal,
        validation_requise: validation,
      })
      setEtape('')
      setDelai('')
      setCanal('email')
      setValidation(false)
      toast.success('Règle ajoutée.')
    } catch {
      toast.error("Erreur lors de l'ajout.")
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap gap-4 items-end p-4 border rounded-lg bg-slate-50">
      <div className="space-y-1">
        <Label htmlFor="etape">Étape</Label>
        <Input
          id="etape"
          type="number"
          min={1}
          value={etape}
          onChange={e => setEtape(e.target.value)}
          className="w-24"
          placeholder="1"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="delai">Délai (jours)</Label>
        <Input
          id="delai"
          type="number"
          min={1}
          value={delai}
          onChange={e => setDelai(e.target.value)}
          className="w-28"
          placeholder="7"
        />
      </div>
      <div className="space-y-1">
        <Label>Canal</Label>
        <Select value={canal} onValueChange={(v) => { if (v) setCanal(v as 'email' | 'sms' | 'courrier') }}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="email">Email</SelectItem>
            <SelectItem value="sms">SMS</SelectItem>
            <SelectItem value="courrier">Courrier AR</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="validation">Validation requise</Label>
        <div className="flex items-center h-10">
          <Switch
            id="validation"
            checked={validation}
            onCheckedChange={setValidation}
          />
        </div>
      </div>
      {error && <p className="w-full text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={loading}>
        {loading ? 'Ajout…' : 'Ajouter la règle'}
      </Button>
    </form>
  )
}
