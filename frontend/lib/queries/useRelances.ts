// frontend/lib/queries/useRelances.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'

export interface Relance {
  id: number
  facture_id: number
  etape: number
  canal: 'email' | 'sms' | 'courrier'
  statut: 'en_attente' | 'validation_requise' | 'envoye' | 'echec'
  contenu: string | null
  date_envoi: string | null
  client_nom: string
  montant: number
}

export function useRelancesEnAttente(pmeId: number | null) {
  return useQuery<Relance[]>({
    queryKey: ['relances', 'validation', pmeId],
    queryFn: async () => {
      const { data } = await api.get(`/relances/en-attente-validation?pme_id=${pmeId}`)
      return data
    },
    enabled: !!pmeId,
    refetchInterval: 30_000,
  })
}

export function useValiderRelance(pmeId: number | null) {
  const queryClient = useQueryClient()
  return useMutation<void, Error, number>({
    mutationFn: async (relanceId: number) => {
      if (!pmeId) throw new Error('Aucune PME sélectionnée')
      await api.post(`/relances/${relanceId}/valider`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['relances', 'validation', pmeId] })
    },
  })
}

export function useRefuserRelance(pmeId: number | null) {
  const queryClient = useQueryClient()
  return useMutation<void, Error, number>({
    mutationFn: async (relanceId: number) => {
      if (!pmeId) throw new Error('Aucune PME sélectionnée')
      await api.post(`/relances/${relanceId}/refuser`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['relances', 'validation', pmeId] })
    },
  })
}
