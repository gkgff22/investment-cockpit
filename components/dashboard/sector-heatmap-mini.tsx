import { createServerSupabaseClient } from '@/lib/supabase'

function color(p: number) {
  if (p >= 80) return 'bg-red-950 text-red-400'
  if (p >= 60) return 'bg-orange-950 text-orange-400'
  if (p >= 40) return 'bg-yellow-950 text-yellow-400'
  if (p >= 20) return 'bg-blue-950 text-blue-400'
  return 'bg-cyan-950 text-cyan-400'
}
function label(p: number) {
  if (p >= 80) return '極高'
  if (p >= 60) return '偏高'
  if (p >= 40) return '中'
  if (p >= 20) return '偏低'
  return '極低'
}

export async function SectorHeatmapMini() {
  const supabase = await createServerSupabaseClient()
  const { data: sectors } = await supabase
    .from('sector_data')
    .select('*')
    .order('snapshot_at', { ascending: false })
    .limit(11)

  return (
    <div className="bg-[#131720] rounded-xl border border-[#1e2530] p-4">
      <div className="text-[9px] uppercase tracking-widest text-slate-500 mb-3">板塊擁擠度</div>
      <div className="grid grid-cols-2 gap-1.5">
        {(sectors ?? []).map(s => (
          <div key={s.id} className={`rounded-md p-2 ${color(s.percentile)}`}>
            <div className="text-[9px] opacity-70 truncate">{s.sector}</div>
            <div className="text-xs font-medium">{label(s.percentile)}</div>
            <div className="text-[9px] opacity-60">{s.percentile}分位</div>
          </div>
        ))}
        {!sectors?.length && <p className="col-span-2 text-xs text-slate-500">尚無資料</p>}
      </div>
    </div>
  )
}
