// frontend/lib/pme-context.tsx
'use client'
import { createContext, useContext, useState, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { usePmes, type Pme } from '@/lib/queries/usePmes'

interface PmeContextType {
  pmeId: number | null
  pme: Pme | null
  pmes: Pme[]
  setPmeId: (id: number) => void
}

const PmeContext = createContext<PmeContextType | null>(null)

export function PmeProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient()
  const [pmeId, setPmeIdState] = useState<number | null>(null)
  const { data: pmes = [] } = usePmes()

  useEffect(() => {
    if (pmes.length > 0 && pmeId === null) {
      setPmeIdState(pmes[0].id)
    }
  }, [pmes, pmeId])

  function setPmeId(id: number) {
    setPmeIdState(id)
    queryClient.invalidateQueries()
  }

  const pme = pmes.find(p => p.id === pmeId) ?? null

  return (
    <PmeContext.Provider value={{ pmeId, pme, pmes, setPmeId }}>
      {children}
    </PmeContext.Provider>
  )
}

export function usePme() {
  const ctx = useContext(PmeContext)
  if (!ctx) throw new Error('usePme must be used inside PmeProvider')
  return ctx
}
