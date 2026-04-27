// frontend/components/layout/PmeSelector.tsx
'use client'
import { usePme } from '@/lib/pme-context'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export function PmeSelector() {
  const { pmeId, pmes, setPmeId } = usePme()

  if (pmes.length === 0) return null

  return (
    <Select
      value={pmeId?.toString() ?? ''}
      onValueChange={(v) => setPmeId(Number(v))}
    >
      <SelectTrigger className="w-full">
        <SelectValue placeholder="Sélectionner une PME" />
      </SelectTrigger>
      <SelectContent>
        {pmes.map(p => (
          <SelectItem key={p.id} value={p.id.toString()}>
            {p.nom}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
