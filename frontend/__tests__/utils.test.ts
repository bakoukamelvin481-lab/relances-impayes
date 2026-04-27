import { describe, it, expect } from 'vitest'
import { getRiskColor, formatMontant } from '@/lib/utils'

describe('getRiskColor', () => {
  it('retourne green pour score < 0.3', () => {
    expect(getRiskColor(0.1)).toBe('green')
    expect(getRiskColor(0.29)).toBe('green')
  })
  it('retourne orange pour 0.3 <= score < 0.6', () => {
    expect(getRiskColor(0.3)).toBe('orange')
    expect(getRiskColor(0.59)).toBe('orange')
  })
  it('retourne red pour score >= 0.6', () => {
    expect(getRiskColor(0.6)).toBe('red')
    expect(getRiskColor(1.0)).toBe('red')
  })
})

describe('formatMontant', () => {
  it('formate en euros', () => {
    expect(formatMontant(1500)).toBe('1 500,00 €')
  })
})
