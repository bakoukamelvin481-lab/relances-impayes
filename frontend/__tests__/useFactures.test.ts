import { describe, it, expect } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement } from 'react'
import { useFacturesImpayes } from '@/lib/queries/useFactures'

function wrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return createElement(QueryClientProvider, { client: queryClient }, children)
}

describe('useFacturesImpayes', () => {
  it('retourne les factures impayées', async () => {
    const { result } = renderHook(() => useFacturesImpayes(1), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toHaveLength(2)
    expect(result.current.data![0].numero).toBe('FAC-001')
    expect(result.current.data![0].jours_retard).toBe(85)
  })

  it('ne lance pas de requête si pmeId est null', () => {
    const { result } = renderHook(() => useFacturesImpayes(null), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
  })
})
