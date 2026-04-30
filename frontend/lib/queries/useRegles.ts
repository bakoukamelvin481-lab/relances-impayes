// frontend/lib/queries/useRegles.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'

export interface Regle {
  id: number
  pme_id: number
  etape: number
  delai_jours: number
  canal: 'email' | 'sms' | 'courrier'
  validation_requise: boolean
}

export interface RegleCreate {
  etape: number
  delai_jours: number
  canal: 'email' | 'sms' | 'courrier'
  validation_requise: boolean
}

export function useRegles(pmeId: number | null) {
  return useQuery<Regle[]>({
    queryKey: ['regles', pmeId],
    queryFn: async () => {
      const { data } = await api.get(`/regles/?pme_id=${pmeId}`)
      return data
    },
    enabled: !!pmeId,
  })
}

export function useCreateRegle(pmeId: number | null) {
  const queryClient = useQueryClient()
  return useMutation<Regle, Error, RegleCreate>({
    mutationFn: async (regle: RegleCreate) => {
      if (!pmeId) throw new Error('Aucune PME sélectionnée')
      const { data } = await api.post(`/regles/?pme_id=${pmeId}`, regle)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['regles', pmeId] })
    },
  })
}

export function useDeleteRegle(pmeId: number | null) {
  const queryClient = useQueryClient()
  return useMutation<void, Error, number>({
    mutationFn: async (regleId: number) => {
      if (!pmeId) throw new Error('Aucune PME sélectionnée')
      await api.delete(`/regles/${regleId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['regles', pmeId] })
    },
  })
}
