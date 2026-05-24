import ky from 'ky'

const BASE = 'https://api.stlouisfed.org/fred'
const KEY = process.env.FRED_API_KEY!

interface FredObservation {
  date: string
  value: string
}

export async function getLatestObservation(seriesId: string): Promise<{ date: string; value: number } | null> {
  const res = await ky.get(`${BASE}/series/observations`, {
    searchParams: {
      series_id: seriesId,
      api_key: KEY,
      file_type: 'json',
      sort_order: 'desc',
      limit: '1',
    },
    timeout: 10000,
  }).json<{ observations: FredObservation[] }>()

  const obs = res.observations?.[0]
  if (!obs || obs.value === '.') return null
  return { date: obs.date, value: parseFloat(obs.value) }
}

// Series IDs we care about
export const FRED_SERIES = {
  FED_FUNDS_RATE: 'FEDFUNDS',
  CPI_YOY: 'CPIAUCSL',
  UNEMPLOYMENT: 'UNRATE',
  GDP_GROWTH: 'A191RL1Q225SBEA',
} as const
