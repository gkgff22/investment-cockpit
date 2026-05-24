import { createServerSupabaseClient } from '@/lib/supabase'

export async function GET() {
  const supabase = await createServerSupabaseClient()

  // Fetch more rows to ensure we have at least one per sector after dedup
  const { data, error } = await supabase
    .from('sector_data')
    .select('*')
    .order('snapshot_at', { ascending: false })
    .limit(66)  // 6 runs × 11 sectors

  if (error) return Response.json({ error: error.message }, { status: 500 })

  // Deduplicate: keep most recent row per sector
  const seen = new Set<string>()
  const deduped = (data ?? []).filter(row => {
    if (seen.has(row.sector)) return false
    seen.add(row.sector)
    return true
  })

  return Response.json(deduped)
}
