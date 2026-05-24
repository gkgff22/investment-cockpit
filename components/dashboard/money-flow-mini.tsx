import { createServerSupabaseClient } from '@/lib/supabase'
import type { EtfFlowValue } from '@/types'

export async function MoneyFlowMini() {
  const supabase = await createServerSupabaseClient()
  const { data: snapshots } = await supabase
    .from('market_snapshots')
    .select('*')
    .eq('type', 'etf_flow')
    .order('fetched_at', { ascending: false })
    .limit(6)

  const flows = (snapshots ?? []).map(s => ({
    ticker: s.key,
    flow: (s.value as EtfFlowValue).flow_1d ?? 0,
  }))

  const maxAbs = Math.max(...flows.map(f => Math.abs(f.flow)), 1)

  return (
    <div className="bg-[#131720] rounded-xl border border-[#1e2530] p-4 col-span-2 row-start-2">
      <div className="text-[9px] uppercase tracking-widest text-slate-500 mb-3">ETF 資金流向</div>
      <div className="grid grid-cols-3 gap-3">
        {flows.map(f => (
          <div key={f.ticker} className="bg-[#0d0f14] rounded-lg p-2">
            <div className="text-xs font-semibold text-slate-200 mb-1.5">{f.ticker}</div>
            <div className="h-1.5 bg-[#1e2530] rounded overflow-hidden">
              <div className="h-1.5 rounded transition-all"
                style={{
                  width: `${(Math.abs(f.flow) / maxAbs) * 100}%`,
                  background: f.flow >= 0 ? '#34d399' : '#f87171',
                }}
              />
            </div>
            <div className={`text-[10px] mt-1 ${f.flow >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {f.flow >= 0 ? '流入 +' : '流出 '}${Math.abs(f.flow).toFixed(2)}B
            </div>
          </div>
        ))}
        {!flows.length && <p className="col-span-3 text-xs text-slate-500">尚無資料</p>}
      </div>
    </div>
  )
}
