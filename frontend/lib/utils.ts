import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getRiskColor(score: number): 'green' | 'orange' | 'red' {
  if (score < 0.3) return 'green'
  if (score < 0.6) return 'orange'
  return 'red'
}

export function formatMontant(montant: number): string {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(montant)
}
