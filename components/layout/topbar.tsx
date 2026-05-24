import { createServerSupabaseClient } from '@/lib/supabase'

export async function Topbar() {
  const supabase = await createServerSupabaseClient()

  // Next FOMC date from calendar
  const { data: fomc } = await supabase
    .from('events_calendar')
    .select('event_date')
    .eq('type', 'fed')
    .gte('event_date', new Date().toISOString().split('T')[0])
    .order('event_date')
    .limit(1)
    .single()

  const daysToFomc = fomc
    ? Math.ceil((new Date(fomc.event_date).getTime() - Date.now()) / 86400000)
    : null

  return (
    <header className="flex items-center gap-3 px-5 py-2.5 bg-[#0d0f14] border-b border-[#1e2530] shrink-0">
      <span className="text-sm font-semibold text-slate-100 flex-1">投資監控座艙</span>
      <span className="flex items-center gap-1.5 bg-[#1e2530] rounded-full px-3 py-1 text-[11px] text-slate-400">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
        即時更新
      </span>
      {daysToFomc != null && (
        <span className="bg-amber-950 text-amber-400 rounded-full px-3 py-1 text-[11px]">
          ⚠ FOMC {daysToFomc}天後
        </span>
      )}
    </header>
  )
}
