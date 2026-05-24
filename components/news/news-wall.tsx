'use client'
import { useState, useEffect } from 'react'
import type { NewsItem } from '@/types'

const CATEGORIES = ['all', 'earnings', 'macro', 'fed', 'holding'] as const
const CATEGORY_LABELS: Record<string, string> = {
  all: '全部', earnings: '財報', macro: '總經', fed: 'FED', holding: '持倉'
}
const CATEGORY_COLORS: Record<string, string> = {
  earnings: 'bg-emerald-950 text-emerald-400',
  macro: 'bg-yellow-950 text-yellow-400',
  fed: 'bg-violet-950 text-violet-400',
  holding: 'bg-blue-950 text-blue-400',
}

export function NewsWall() {
  const [category, setCategory] = useState<string>('all')
  const [items, setItems] = useState<NewsItem[]>([])

  useEffect(() => {
    const params = new URLSearchParams({ limit: '30' })
    if (category !== 'all') params.set('category', category)
    fetch(`/api/news?${params}`).then(r => r.json()).then(setItems)
  }, [category])

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {CATEGORIES.map(cat => (
          <button key={cat}
            onClick={() => setCategory(cat)}
            className={`px-3 py-1 rounded-full text-xs transition-colors ${
              category === cat
                ? 'bg-blue-600 text-white'
                : 'bg-[#1e2530] text-slate-400 hover:text-slate-200'
            }`}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      <div className="space-y-0 divide-y divide-[#1e2530]">
        {items.map(item => (
          <a key={item.id} href={item.url} target="_blank" rel="noopener noreferrer"
            className="block py-3 hover:bg-[#131720] px-2 -mx-2 rounded transition-colors">
            <div className="flex items-start gap-2 mb-1">
              <span className={`text-[8px] px-1.5 py-0.5 rounded font-medium uppercase tracking-wide ${CATEGORY_COLORS[item.category] ?? ''}`}>
                {CATEGORY_LABELS[item.category]}
              </span>
              {item.tickers.slice(0, 3).map(t => (
                <span key={t} className="text-[8px] px-1.5 py-0.5 rounded bg-[#1e2530] text-slate-400">{t}</span>
              ))}
            </div>
            <div className="text-sm text-slate-200 leading-snug">{item.headline}</div>
            <div className="text-[10px] text-slate-500 mt-1">
              {item.source} · {new Date(item.published_at).toLocaleString('zh-TW', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </div>
          </a>
        ))}
      </div>
    </div>
  )
}
