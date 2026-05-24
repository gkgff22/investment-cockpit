// RSI(period) from an array of closing prices (oldest first)
export function calculateRSI(closes: number[], period = 14): number {
  if (closes.length < period + 1) return 50

  const tail = closes.slice(-(period + 1))  // use the most recent period+1 bars
  let gains = 0
  let losses = 0

  for (let i = 1; i <= period; i++) {
    const diff = tail[i] - tail[i - 1]
    if (diff > 0) gains += diff
    else losses += Math.abs(diff)
  }

  const avgGain = gains / period
  const avgLoss = losses / period

  if (avgLoss === 0) return 100
  if (avgGain === 0) return 0

  const rs = avgGain / avgLoss
  return 100 - 100 / (1 + rs)
}

// Scale a value to 0–100 within a history range
export function normalizeTo100(value: number, history: number[]): number {
  if (history.length === 0) return 50
  const min = Math.min(...history)
  const max = Math.max(...history)
  if (max === min) return 50
  return Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))
}

// Percentile rank of value within history (0–100)
export function percentileRank(value: number, history: number[]): number {
  if (history.length === 0) return 50
  const below = history.filter(v => v < value).length
  return Math.round((below / history.length) * 100)
}

// Weighted crowding score: RSI 40% + relative strength 30% + flow 30%
export function computeCrowdingScore(
  rsi: number,           // 0–100
  relStrength: number,   // 0–100 (30-day return vs SPY, normalized)
  flowNormalized: number // 0–100 (5-day net flow, normalized)
): number {
  return rsi * 0.4 + relStrength * 0.3 + flowNormalized * 0.3
}
