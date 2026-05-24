import { createServiceClient } from '@/lib/supabase'
import { getLatestObservation, FRED_SERIES } from '@/lib/api/fred'

export async function runMacroFetch(): Promise<{ fetched: number }> {
  const supabase = createServiceClient()
  let fetched = 0

  for (const [name, seriesId] of Object.entries(FRED_SERIES)) {
    try {
      const obs = await getLatestObservation(seriesId)
      if (!obs) continue

      await supabase.from('market_snapshots').insert({
        type: 'macro',
        key: seriesId,
        value: { name, date: obs.date, value: obs.value },
      })
      fetched++
    } catch (err) {
      console.error(`macro-fetch failed for ${seriesId}:`, err)
    }
  }

  return { fetched }
}
