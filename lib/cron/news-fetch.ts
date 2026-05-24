import { createServiceClient } from '@/lib/supabase'
import { getCompanyNews, sleep, type FinnhubNewsItem } from '@/lib/api/finnhub'
import { getTickerNews, type PolygonNewsItem } from '@/lib/api/polygon'
import type { NewsItem } from '@/types'

function toDateString(daysAgo: number): string {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  return d.toISOString().split('T')[0]
}

function classifyCategory(item: FinnhubNewsItem | PolygonNewsItem): NewsItem['category'] {
  const text = ('headline' in item ? item.headline : item.title).toLowerCase()
  if (/earnings|eps|revenue|quarterly|profit/.test(text)) return 'earnings'
  if (/fed|fomc|federal reserve|interest rate|powell/.test(text)) return 'fed'
  if (/cpi|inflation|gdp|unemployment|jobs|macro/.test(text)) return 'macro'
  return 'holding'
}

export async function runNewsFetch(): Promise<{ inserted: number }> {
  const supabase = createServiceClient()

  const { data: holdings } = await supabase.from('holdings').select('ticker')
  const tickers = [...new Set(holdings?.map(h => h.ticker) ?? [])]

  if (!tickers.length) return { inserted: 0 }

  const from = toDateString(2)
  const to = toDateString(0)
  const rows: Omit<NewsItem, 'id' | 'created_at'>[] = []

  for (const ticker of tickers) {
    try {
      // Finnhub news
      const finnhubItems = await getCompanyNews(ticker, from, to)
      for (const item of finnhubItems.slice(0, 5)) {
        rows.push({
          headline: item.headline,
          summary: item.summary,
          tickers: [ticker],
          category: classifyCategory(item),
          source: item.source,
          url: item.url,
          published_at: new Date(item.datetime * 1000).toISOString(),
        })
      }
      await sleep(250)

      // Polygon news
      const polygonItems = await getTickerNews(ticker)
      for (const item of polygonItems.slice(0, 5)) {
        rows.push({
          headline: item.title,
          summary: item.description,
          tickers: item.tickers,
          category: classifyCategory(item),
          source: item.publisher.name,
          url: item.article_url,
          published_at: item.published_utc,
        })
      }
      await sleep(250)
    } catch (err) {
      console.error(`news-fetch failed for ${ticker}:`, err)
    }
  }

  if (!rows.length) return { inserted: 0 }

  // Upsert by URL (UNIQUE constraint handles dedup)
  const { error } = await supabase
    .from('news_items')
    .upsert(rows, { onConflict: 'url', ignoreDuplicates: true })

  if (error) throw new Error(`news upsert failed: ${error.message}`)

  return { inserted: rows.length }
}
