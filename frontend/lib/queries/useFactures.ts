// frontend/lib/queries/useFactures.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'

export interface Facture {
  id: number
  numero: string
  montant: number
  date_emission: string
  date_echeance: string
  statut: 'impayee' | 'partiellement_payee' | 'payee' | 'en_litige'
  client_id: number
  client_nom: string
  jours_retard: number
}

export interface ImportResult {
  imported: number
  errors: string[]
}

export function useFacturesImpayes(pmeId: number | null) {
  return useQuery<Facture[]>({
    queryKey: ['factures', 'impayes', pmeId],
    queryFn: async () => {
      const { data } = await api.get(`/factures/impayes?pme_id=${pmeId}`)
      return data
    },
    enabled: !!pmeId,
    refetchInterval: 60_000,
  })
}

export interface FactureStats {
  total: number
  impayes: number
  montant_total_impaye: number
  taux_recouvrement: number
}

export function useFactureStats(pmeId: number | null) {
  return useQuery<FactureStats>({
    queryKey: ['factures', 'stats', pmeId],
    queryFn: async () => {
      const { data } = await api.get(`/factures/stats?pme_id=${pmeId}`)
      return data
    },
    enabled: !!pmeId,
    refetchInterval: 60_000,
  })
}

export function useImportCsv(pmeId: number | null) {
  const queryClient = useQueryClient()
  return useMutation<ImportResult, Error, File>({
    mutationFn: async (file: File) => {
      if (!pmeId) throw new Error('Aucune PME sélectionnée')
      const form = new FormData()
      form.append('file', file)
      form.append('pme_id', String(pmeId))
      const { data } = await api.post('/factures/import-csv', form)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['factures', 'impayes', pmeId] })
    },
  })
}
