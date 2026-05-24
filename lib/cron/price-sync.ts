import { createServiceClient } from '@/lib/supabase'
import { getQuote, sleep } from '@/lib/api/finnhub'

export async function runPriceSync(): Promise<{ updated: number }> {
  const supabase = createServiceClient()

  const { data: holdings, error } = await supabase
    .from('holdings')
    .select('id, ticker')

  if (error) throw new Error(`Failed to fetch holdings: ${error.message}`)
  if (!holdings?.length) return { updated: 0 }

  let updated = 0

  for (const holding of holdings) {
    try {
      const quote = await getQuote(holding.ticker)

      await supabase
        .from('holdings')
        .update({ current_price: quote.c, updated_at: new Date().toISOString() })
        .eq('id', holding.id)

      updated++
      await sleep(200)  // Finnhub free: 60 req/min
    } catch (err) {
      console.error(`price-sync failed for ${holding.ticker}:`, err)
    }
  }

  return { updated }
}
