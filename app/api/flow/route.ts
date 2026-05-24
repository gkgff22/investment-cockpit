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
    .limit(ETF_TICKERS.length)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data ?? [])
}
