'use client'
import { useState, useEffect } from 'react'
import type { HoldingWithPL } from '@/types'

export function HoldingsTable() {
  const [holdings, setHoldings] = useState<HoldingWithPL[]>([])

  useEffect(() => {
    fetch('/api/holdings').then(r => r.json()).then(setHoldings)
  }, [])

  const totalValue = holdings.reduce((s, h) => s + h.market_value, 0)
  const totalPL = holdings.reduce((s, h) => s + h.gain_loss, 0)

  return (
    <div className="space-y-4">
      <div className="flex gap-4">
        <div className="bg-[#131720] rounded-lg p-4 border border-[#1e2530]">
          <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1">總市值</div>
          <div className="text-2xl font-light text-slate-100">${totalValue.toLocaleString('en-US', { maximumFractionDigits: 0 })}</div>
        </div>
        <div className="bg-[#131720] rounded-lg p-4 border border-[#1e2530]">
          <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1">總損益</div>
          <div className={`text-2xl font-light ${totalPL >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {totalPL >= 0 ? '+' : ''}${totalPL.toLocaleString('en-US', { maximumFractionDigits: 0 })}
          </div>
        </div>
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[#1e2530] text-[10px] uppercase tracking-widest text-slate-500">
            <th className="text-left py-2 pr-4">代號</th>
            <th className="text-left py-2 pr-4">名稱</th>
            <th className="text-right py-2 pr-4">股數</th>
            <th className="text-right py-2 pr-4">成本</th>
            <th className="text-right py-2 pr-4">現價</th>
            <th className="text-right py-2 pr-4">市值</th>
            <th className="text-right py-2">損益</th>
          </tr>
        </thead>
        <tbody>
          {holdings.map(h => (
            <tr key={h.id} className="border-b border-[#1a2030] hover:bg-[#131720]">
              <td className="py-2.5 pr-4 font-semibold text-slate-100">{h.ticker}</td>
              <td className="py-2.5 pr-4 text-slate-400 text-xs">{h.company_name ?? '—'}</td>
              <td className="py-2.5 pr-4 text-right text-slate-300">{h.shares}</td>
              <td className="py-2.5 pr-4 text-right text-slate-400">${h.cost_basis.toFixed(2)}</td>
              <td className="py-2.5 pr-4 text-right text-slate-300">${(h.current_price ?? 0).toFixed(2)}</td>
              <td className="py-2.5 pr-4 text-right text-slate-300">${h.market_value.toFixed(0)}</td>
              <td className={`py-2.5 text-right ${h.gain_loss >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {h.gain_loss >= 0 ? '+' : ''}{h.gain_loss_pct.toFixed(1)}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
