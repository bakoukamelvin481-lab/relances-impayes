// frontend/lib/queries/useClients.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'

export interface Client {
  id: number
  nom: string
  email: string
  telephone: string | null
  score_risque: number
  en_pause: boolean
}

export function useClients(pmeId: number | null) {
  return useQuery<Client[]>({
    queryKey: ['clients', pmeId],
    queryFn: async () => {
      const { data } = await api.get(`/clients/?pme_id=${pmeId}`)
      return data
    },
    enabled: !!pmeId,
  })
}

export function useTogglePause(pmeId: number | null) {
  const queryClient = useQueryClient()
  return useMutation<{ client_id: number; en_pause: boolean }, Error, number>({
    mutationFn: async (clientId: number) => {
      if (!pmeId) throw new Error('Aucune PME sélectionnée')
      const { data } = await api.post(`/clients/${clientId}/pause`)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients', pmeId] })
    },
  })
}
