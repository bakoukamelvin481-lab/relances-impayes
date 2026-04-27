// frontend/lib/queries/usePmes.ts
import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'

export interface Pme {
  id: number
  nom: string
  email: string
}

export function usePmes() {
  return useQuery<Pme[]>({
    queryKey: ['pmes'],
    queryFn: async () => {
      const { data } = await api.get('/pmes/')
      return data
    },
  })
}
