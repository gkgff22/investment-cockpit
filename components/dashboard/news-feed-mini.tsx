import { createServerSupabaseClient } from '@/lib/supabase'

const COLORS: Record<string, string> = {
  earnings: 'bg-emerald-950 text-emerald-400',
  macro: 'bg-yellow-950 text-yellow-400',
  fed: 'bg-violet-950 text-violet-400',
  holding: 'bg-blue-950 text-blue-400',
}
const LABELS: Record<string, string> = {
  earnings: '財報', macro: '總經', fed: 'FED', holding: '持倉'
}

export async function NewsFeedMini() {
  const supabase = await createServerSupabaseClient()
  const { data: news } = await supabase
    .from('news_items')
    .select('*')
    .order('published_at', { ascending: false })
    .limit(8)

  return (
    <div className="bg-[#131720] rounded-xl border border-[#1e2530] p-4 row-span-2 overflow-y-auto">
      <div className="text-[9px] uppercase tracking-widest text-slate-500 mb-3">持倉相關新聞</div>
      <div className="space-y-0 divide-y divide-[#1e2530]">
        {(news ?? []).map(item => (
          <a key={item.id} href={item.url} target="_blank" rel="noopener noreferrer"
            className="block py-3 hover:opacity-80 transition-opacity">
            <span className={`text-[8px] px-1.5 py-0.5 rounded font-medium uppercase ${COLORS[item.category]}`}>
              {LABELS[item.category]}
            </span>
            <p className="text-xs text-slate-200 mt-1 leading-snug">{item.headline}</p>
            <p className="text-[10px] text-slate-500 mt-0.5">{item.source}</p>
          </a>
        ))}
        {!news?.length && <p className="text-xs text-slate-500 py-4">尚無新聞</p>}
      </div>
    </div>
  )
}
