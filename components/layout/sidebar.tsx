'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const NAV = [
  { href: '/',          icon: '⊞', label: '總覽' },
  { href: '/portfolio', icon: '💼', label: '持倉' },
  { href: '/news',      icon: '📰', label: '新聞' },
  { href: '/sectors',   icon: '🌡', label: '板塊' },
  { href: '/flow',      icon: '💸', label: '資金' },
]

export function Sidebar() {
  const path = usePathname()
  return (
    <aside className="flex flex-col items-center w-14 bg-[#0a0c10] border-r border-[#1e2530] py-4 gap-2 shrink-0">
      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center text-white font-bold text-sm mb-4">
        艙
      </div>
      {NAV.map(({ href, icon, label }) => (
        <Link
          key={href}
          href={href}
          title={label}
          className={`w-9 h-9 rounded-lg flex items-center justify-center text-lg transition-colors
            ${path === href
              ? 'bg-[#1e2530] text-blue-400'
              : 'text-slate-600 hover:bg-[#1a1f2a] hover:text-slate-400'
            }`}
        >
          {icon}
        </Link>
      ))}
      <div className="flex-1" />
      <Link href="/settings" title="設定"
        className="w-9 h-9 rounded-lg flex items-center justify-center text-lg text-slate-600 hover:text-slate-400">
        ⚙
      </Link>
    </aside>
  )
}
