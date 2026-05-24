export interface Holding {
  id: string
  ticker: string
  company_name: string | null
  shares: number
  cost_basis: number        // per share
  current_price: number | null
  sector: string | null
  updated_at: string
}

export interface HoldingWithPL extends Holding {
  market_value: number
  gain_loss: number
  gain_loss_pct: number
}

export interface NewsItem {
  id: string
  headline: string
  summary: string | null
  tickers: string[]
  category: 'earnings' | 'macro' | 'fed' | 'holding'
  source: string | null
  url: string
  published_at: string
  created_at: string
}

export interface MarketSnapshot {
  id: string
  type: 'etf_flow' | 'fear_greed' | 'macro'
  key: string
  value: Record<string, unknown>
  fetched_at: string
}

export interface SectorData {
  id: string
  sector: string
  etf_ticker: string | null
  crowding_score: number
  percentile: number
  flow_1d: number
  snapshot_at: string
}

export interface Alert {
  id: string
  type: 'price_drop' | 'earnings_eve' | 'fed_eve' | 'sector_high'
  ticker: string | null
  condition: Record<string, unknown>
  enabled: boolean
  last_fired_at: string | null
}

export interface CalendarEvent {
  id: string
  type: 'earnings' | 'fed' | 'macro'
  ticker: string | null
  title: string
  event_date: string
  notified: boolean
}

// Finnhub quote response
export interface FinnhubQuote {
  c: number   // current price
  d: number   // change
  dp: number  // percent change
  h: number   // high
  l: number   // low
  o: number   // open
  pc: number  // previous close
}

// ETF flow data stored in market_snapshots.value
export interface EtfFlowValue {
  ticker: string
  flow_1d: number   // net flow in USD billions
  volume: number
  close: number
  prev_close: number
}
