import { http, HttpResponse } from 'msw'
import type { Facture } from '@/lib/queries/useFactures'

const mockFactures: Facture[] = [
  {
    id: 1,
    numero: 'FAC-001',
    montant: 1500,
    date_emission: '2026-01-01',
    date_echeance: '2026-02-01',
    statut: 'impayee',
    client_id: 1,
    client_nom: 'Client A',
    jours_retard: 85,
  },
  {
    id: 2,
    numero: 'FAC-002',
    montant: 800,
    date_emission: '2026-01-15',
    date_echeance: '2026-02-15',
    statut: 'impayee',
    client_id: 2,
    client_nom: 'Client B',
    jours_retard: 71,
  },
]

export const handlers = [
  http.get('http://localhost/api/proxy/factures/impayes', () => {
    return HttpResponse.json(mockFactures)
  }),
]
