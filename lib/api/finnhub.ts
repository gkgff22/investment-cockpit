import ky from 'ky'
import type { FinnhubQuote } from '@/types'

const BASE = 'https://finnhub.io/api/v1'
const TOKEN = process.env.FINNHUB_API_KEY!

function api() {
  return ky.create({ prefix: BASE, searchParams: { token: TOKEN }, timeout: 10000 })
}

export async function getQuote(ticker: string): Promise<FinnhubQuote> {
  return api().get('quote', { searchParams: { symbol: ticker } }).json<FinnhubQuote>()
}

export interface FinnhubNewsItem {
  id: string
  headline: string
  summary: string
  source: string
  url: string
  datetime: number  // unix timestamp
  related: string   // comma-separated tickers
  category: string
}

export async function getCompanyNews(ticker: string, from: string, to: string): Promise<FinnhubNewsItem[]> {
  // from/to: 'YYYY-MM-DD'
  return api().get('company-news', {
    searchParams: { symbol: ticker, from, to }
  }).json<FinnhubNewsItem[]>()
}

export interface FinnhubEarningsEvent {
  date: string        // 'YYYY-MM-DD'
  symbol: string
  epsEstimate: number | null
  hour: string        // 'bmo' | 'amc' | 'dmh'
}

export async function getEarningsCalendar(from: string, to: string): Promise<FinnhubEarningsEvent[]> {
  const res = await api().get('calendar/earnings', {
    searchParams: { from, to }
  }).json<{ earningsCalendar: FinnhubEarningsEvent[] }>()
  return res.earningsCalendar ?? []
}

// Delay helper for rate limiting
export function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}
