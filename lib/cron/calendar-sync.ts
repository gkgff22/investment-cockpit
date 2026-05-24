import { createServiceClient } from '@/lib/supabase'
import { getEarningsCalendar } from '@/lib/api/finnhub'

function toDateString(daysFromNow: number): string {
  const d = new Date()
  d.setDate(d.getDate() + daysFromNow)
  return d.toISOString().split('T')[0]
}

export async function runCalendarSync(): Promise<{ synced: number }> {
  const supabase = createServiceClient()

  const { data: holdings } = await supabase.from('holdings').select('ticker')
  const tickers = new Set(holdings?.map(h => h.ticker) ?? [])
  if (!tickers.size) return { synced: 0 }

  const from = toDateString(0)
  const to = toDateString(60)  // next 60 days

  const events = await getEarningsCalendar(from, to)
  const relevant = events.filter(e => tickers.has(e.symbol))

  let synced = 0
  for (const event of relevant) {
    const { error } = await supabase.from('events_calendar').upsert({
      type: 'earnings',
      ticker: event.symbol,
      title: `${event.symbol} Earnings${event.epsEstimate != null ? ` · EPS Est. $${event.epsEstimate}` : ''}`,
      event_date: event.date,
      notified: false,
    }, { onConflict: 'ticker,event_date', ignoreDuplicates: true })

    if (!error) synced++
  }

  return { synced }
}
