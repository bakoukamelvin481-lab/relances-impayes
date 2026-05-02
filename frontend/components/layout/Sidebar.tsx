'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useRelancesEnAttente } from '@/lib/queries/useRelances'
import { usePme } from '@/lib/pme-context'
import { PmeSelector } from './PmeSelector'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: '📊' },
  { href: '/dashboard/factures', label: 'Factures impayées', icon: '📄' },
  { href: '/dashboard/clients', label: 'Clients', icon: '👤' },
  { href: '/dashboard/relances', label: 'File de validation', icon: '📬' },
  { href: '/dashboard/regles', label: 'Règles de relance', icon: '⚙️' },
]

export function Sidebar() {
  const pathname = usePathname()
  const { pmeId } = usePme()
  const { data: relances = [] } = useRelancesEnAttente(pmeId)
  const nbEnAttente = relances.length

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    window.location.href = '/login'
  }

  return (
    <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col h-screen">
      <div className="p-4 border-b border-slate-700">
        <h1 className="text-lg font-bold">Relances PME</h1>
      </div>
      <div className="p-4 border-b border-slate-700">
        <PmeSelector />
      </div>
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map(item => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors',
              pathname === item.href
                ? 'bg-slate-700 text-white'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            )}
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
            {item.href === '/dashboard/relances' && nbEnAttente > 0 && (
              <Badge variant="destructive" className="ml-auto text-xs">
                {nbEnAttente}
              </Badge>
            )}
          </Link>
        ))}
      </nav>
      <div className="p-4 border-t border-slate-700">
        <button
          onClick={handleLogout}
          className="text-sm text-slate-400 hover:text-white w-full text-left"
        >
          Se déconnecter
        </button>
      </div>
    </aside>
  )
}
