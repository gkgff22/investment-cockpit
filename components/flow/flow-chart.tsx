'use client'
import { useState, useEffect } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import type { MarketSnapshot } from '@/types'

export function FlowChart() {
  const [snapshots, setSnapshots] = useState<MarketSnapshot[]>([])

  useEffect(() => {
    fetch('/api/flow').then(r => r.json()).then(setSnapshots)
  }, [])

  const data = snapshots.map(s => {
    const value = s.value as Record<string, unknown>
    return {
      ticker: s.key,
      flow: (value.flow_1d as number) ?? 0,
    }
  }).sort((a, b) => b.flow - a.flow)

  if (!data.length) {
    return <div className="text-slate-500 text-sm">尚無資料。觸發 sector-flow cron 後會顯示。</div>
  }

  return (
    <div>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
          <XAxis dataKey="ticker" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false}
            tickFormatter={(v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}B`} />
          <Tooltip
            contentStyle={{ background: '#131720', border: '1px solid #1e2530', borderRadius: 6 }}
            labelStyle={{ color: '#f1f5f9' }}
            formatter={(v: unknown) => {
              const num = typeof v === 'number' ? v : 0
              return [`${num >= 0 ? '+' : ''}$${num.toFixed(2)}B`, '資金流向']
            }}
          />
          <Bar dataKey="flow" radius={[3, 3, 0, 0]}>
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.flow >= 0 ? '#34d399' : '#f87171'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {data.map(d => (
          <div key={d.ticker} className="bg-[#131720] rounded p-2 border border-[#1e2530]">
            <div className="text-xs font-semibold text-slate-200">{d.ticker}</div>
            <div className={`text-xs mt-0.5 ${d.flow >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {d.flow >= 0 ? '+' : ''}{d.flow.toFixed(2)}B
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
