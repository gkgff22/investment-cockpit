import { createServerSupabaseClient } from '@/lib/supabase'

const ETF_TICKERS = ['SPY', 'QQQ', 'XLK', 'HYG', 'IEF', 'GLD']

export async function GET() {
  const supabase = await createServerSupabaseClient()

  const { data, error } = await supabase
    .from('market_snapshots')
    .select('*')
    .eq('type', 'etf_flow')
    .in('key', ETF_TICKERS)
    .order('fetched_at', { ascending: false })
    .limit(ETF_TICKERS.length * 10)  // fetch extra to deduplicate

  if (error) return Response.json({ error: error.message }, { status: 500 })

  // Deduplicate: keep most recent row per ticker
  const seen = new Set<string>()
  const deduped = (data ?? []).filter(row => {
    if (seen.has(row.key)) return false
    seen.add(row.key)
    return true
  })

  return Response.json(deduped)
}
