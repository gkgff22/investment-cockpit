import ky from 'ky'

const BASE = 'https://api.polygon.io'
const KEY = process.env.POLYGON_API_KEY!

function api() {
  return ky.create({ prefix: BASE, searchParams: { apiKey: KEY }, timeout: 15000 })
}

export interface PolygonBar {
  t: number   // timestamp ms
  o: number   // open
  h: number   // high
  l: number   // low
  c: number   // close
  v: number   // volume
}

// Fetch daily OHLCV bars for a ticker
export async function getDailyBars(ticker: string, from: string, to: string): Promise<PolygonBar[]> {
  // from/to: 'YYYY-MM-DD'
  const res = await api().get(`v2/aggs/ticker/${ticker}/range/1/day/${from}/${to}`).json<{
    results: PolygonBar[]
    status: string
  }>()
  return res.results ?? []
}

export interface PolygonNewsItem {
  id: string
  title: string
  description: string
  article_url: string
  published_utc: string
  tickers: string[]
  publisher: { name: string }
}

// Fetch news for a ticker
export async function getTickerNews(ticker: string): Promise<PolygonNewsItem[]> {
  const res = await api().get('v2/reference/news', {
    searchParams: { ticker, limit: '10', order: 'desc' }
  }).json<{ results: PolygonNewsItem[] }>()
  return res.results ?? []
}

// Fetch previous day's grouped data (all tickers — used for ETF flow proxy)
export async function getGroupedDaily(date: string): Promise<{ T: string; v: number; c: number; o: number }[]> {
  // date: 'YYYY-MM-DD'
  const res = await api().get(`v2/aggs/grouped/locale/us/market/stocks/${date}`).json<{
    results: { T: string; v: number; c: number; o: number }[]
  }>()
  return res.results ?? []
}
