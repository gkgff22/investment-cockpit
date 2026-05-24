import { createServiceClient } from '@/lib/supabase'
import { getDailyBars } from '@/lib/api/polygon'
import { sleep } from '@/lib/api/finnhub'
import {
  calculateRSI,
  computeCrowdingScore,
  normalizeTo100,
  percentileRank,
} from '@/lib/utils/crowding'

const SECTOR_ETFS: { sector: string; ticker: string }[] = [
  { sector: 'Technology', ticker: 'XLK' },
  { sector: 'Healthcare', ticker: 'XLV' },
  { sector: 'Financials', ticker: 'XLF' },
  { sector: 'Consumer Discretionary', ticker: 'XLY' },
  { sector: 'Consumer Staples', ticker: 'XLP' },
  { sector: 'Energy', ticker: 'XLE' },
  { sector: 'Industrials', ticker: 'XLI' },
  { sector: 'Materials', ticker: 'XLB' },
  { sector: 'Real Estate', ticker: 'XLRE' },
  { sector: 'Utilities', ticker: 'XLU' },
  { sector: 'Communication', ticker: 'XLC' },
]

function toDateString(daysAgo: number): string {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  return d.toISOString().split('T')[0]
}

export async function runSectorFlow(): Promise<{ sectors: number }> {
  const supabase = createServiceClient()
  const from = toDateString(300) // ~252 trading days of history
  const to = toDateString(0)

  // Fetch SPY for relative strength baseline
  const spyBars = await getDailyBars('SPY', from, to)
  const spyCloses = spyBars.map((b) => b.c)
  const spy30dReturn =
    spyCloses.length >= 30
      ? (spyCloses[spyCloses.length - 1] - spyCloses[spyCloses.length - 30]) /
        spyCloses[spyCloses.length - 30]
      : 0

  await sleep(200)

  const rows: Array<{
    sector: string
    etf_ticker: string
    crowding_score: number
    percentile: number
    flow_1d: number
  }> = []

  for (const { sector, ticker } of SECTOR_ETFS) {
    try {
      const bars = await getDailyBars(ticker, from, to)
      await sleep(200) // Polygon free: 5 req/min

      if (bars.length < 20) continue

      const closes = bars.map((b) => b.c)
      const volumes = bars.map((b) => b.v)

      // RSI(14)
      const rsi = calculateRSI(closes, 14)

      // 30-day relative return vs SPY (normalized 0–100)
      const etf30dReturn =
        closes.length >= 30
          ? (closes[closes.length - 1] - closes[closes.length - 30]) /
            closes[closes.length - 30]
          : 0
      const relReturn = etf30dReturn - spy30dReturn
      // normalize relative return: typical range -20% to +20%
      const relStrength = normalizeTo100(relReturn, [
        -0.2,
        0.2,
        ...Array.from({ length: 10 }, (_, i) => -0.2 + i * 0.04),
      ])

      // 5-day volume flow proxy (above-average volume = more flow)
      const avgVol =
        volumes.slice(0, -5).reduce((a, b) => a + b, 0) /
        Math.max(volumes.length - 5, 1)
      const recentVol = volumes.slice(-5).reduce((a, b) => a + b, 0) / 5
      const flowNormalized = normalizeTo100(recentVol / avgVol, [
        0.5,
        0.5,
        1,
        1.5,
        2,
      ])

      const crowding_score = computeCrowdingScore(rsi, relStrength, flowNormalized)

      // Percentile vs last 252 days of scores stored in DB
      const { data: history } = await supabase
        .from('sector_data')
        .select('crowding_score')
        .eq('sector', sector)
        .order('snapshot_at', { ascending: false })
        .limit(252)

      const historicalScores = history?.map((r) => r.crowding_score) ?? []
      const percentile = percentileRank(crowding_score, historicalScores)

      // Flow in USD billions: (close - prev_close) / prev_close * volume * close / 1e9
      const lastBar = bars[bars.length - 1]
      const prevBar = bars[bars.length - 2]
      const flow_1d =
        prevBar
          ? ((lastBar.c - prevBar.c) / prevBar.c) * lastBar.v * lastBar.c / 1e9
          : 0

      rows.push({ sector, etf_ticker: ticker, crowding_score, percentile, flow_1d })

      // Also store ETF-level flow in market_snapshots so /api/flow can read it
      await supabase.from('market_snapshots').insert({
        type: 'etf_flow',
        key: ticker,
        value: {
          ticker,
          flow_1d,
          close: lastBar.c,
          prev_close: prevBar?.c ?? lastBar.c,
          volume: lastBar.v,
        },
      })
    } catch (err) {
      console.error(`sector-flow failed for ${ticker}:`, err)
    }
  }

  // Also fetch flow for SPY, QQQ, HYG, IEF, GLD (not in SECTOR_ETFS)
  const EXTRA_ETFS = ['SPY', 'QQQ', 'HYG', 'IEF', 'GLD']
  for (const etf of EXTRA_ETFS) {
    try {
      const bars = await getDailyBars(etf, toDateString(5), to)
      await sleep(200)
      if (bars.length >= 2) {
        const last = bars[bars.length - 1]
        const prev = bars[bars.length - 2]
        const flow_1d = ((last.c - prev.c) / prev.c) * last.v * last.c / 1e9
        await supabase.from('market_snapshots').insert({
          type: 'etf_flow',
          key: etf,
          value: {
            ticker: etf,
            flow_1d,
            close: last.c,
            prev_close: prev.c,
            volume: last.v,
          },
        })
      }
    } catch (err) {
      console.error(`extra ETF flow failed for ${etf}:`, err)
    }
  }

  if (rows.length) {
    const { error } = await supabase.from('sector_data').insert(rows)
    if (error) throw new Error(`sector_data insert failed: ${error.message}`)
  }

  return { sectors: rows.length }
}
