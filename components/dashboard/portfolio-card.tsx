import { createServerSupabaseClient } from '@/lib/supabase'
import type { HoldingWithPL } from '@/types'

export async function PortfolioCard() {
  const supabase = await createServerSupabaseClient()
  const { data: holdings } = await supabase.from('holdings').select('*').order('ticker')

  const withPL: HoldingWithPL[] = (holdings ?? []).map(h => {
    const price = h.current_price ?? h.cost_basis
    return {
      ...h,
      market_value: price * h.shares,
      gain_loss: (price - h.cost_basis) * h.shares,
      gain_loss_pct: (price - h.cost_basis) / h.cost_basis * 100,
    }
  })

  const totalValue = withPL.reduce((s, h) => s + h.market_value, 0)
  const totalPL = withPL.reduce((s, h) => s + h.gain_loss, 0)
  const totalPLPct = totalValue > 0 ? totalPL / totalValue * 100 : 0

  // Sector distribution
  const bySector = withPL.reduce<Record<string, number>>((acc, h) => {
    const s = h.sector ?? 'Other'
    acc[s] = (acc[s] ?? 0) + h.market_value
    return acc
  }, {})

  const SECTOR_COLORS: Record<string, string> = {
    'Technology': '#3b82f6', 'Healthcare': '#10b981', 'Financials': '#8b5cf6',
    'Consumer Discretionary': '#f59e0b', 'Energy': '#ef4444', 'Other': '#06b6d4',
  }
  const maxVal = Math.max(...Object.values(bySector), 1)

  return (
    <div className="bg-[#131720] rounded-xl border border-[#1e2530] p-4">
      <div className="text-[9px] uppercase tracking-widest text-slate-500 mb-3">持倉總覽</div>
      <div className="text-3xl font-light text-slate-100 tabular-nums">
        ${totalValue.toLocaleString('en-US', { maximumFractionDigits: 0 })}
      </div>
      <div className={`text-sm mt-1 ${totalPL >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
        {totalPL >= 0 ? '▲' : '▼'} ${Math.abs(totalPL).toFixed(0)} ({totalPLPct >= 0 ? '+' : ''}{totalPLPct.toFixed(2)}%)
      </div>

      {/* Sector bar chart */}
      <div className="flex gap-1 items-end mt-4 h-12">
        {Object.entries(bySector).map(([sector, val]) => (
          <div key={sector} title={`${sector}: $${val.toFixed(0)}`}
            className="rounded-sm flex-1"
            style={{ height: `${(val / maxVal) * 100}%`, background: SECTOR_COLORS[sector] ?? '#64748b' }}
          />
        ))}
      </div>

      {/* Holdings list */}
      <div className="mt-4 space-y-1.5">
        {withPL.slice(0, 5).map(h => (
          <div key={h.id} className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-200 w-12">{h.ticker}</span>
            <div className="flex-1 h-1 bg-[#1e2530] rounded">
              <div className="h-1 rounded" style={{
                width: `${Math.min((h.market_value / (totalValue || 1)) * 100, 100)}%`,
                background: SECTOR_COLORS[h.sector ?? 'Other'] ?? '#64748b'
              }} />
            </div>
            <span className="text-xs text-slate-400 w-16 text-right">${h.market_value.toFixed(0)}</span>
            <span className={`text-xs w-14 text-right ${h.gain_loss_pct >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {h.gain_loss_pct >= 0 ? '+' : ''}{h.gain_loss_pct.toFixed(1)}%
            </span>
          </div>
        ))}
        {!withPL.length && <p className="text-xs text-slate-500">尚無持倉。請到 /portfolio 匯入 CSV。</p>}
      </div>
    </div>
  )
}
