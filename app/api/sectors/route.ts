import { createServerSupabaseClient } from '@/lib/supabase'

export async function GET() {
  const supabase = await createServerSupabaseClient()

  // Latest snapshot per sector
  const { data, error } = await supabase
    .from('sector_data')
    .select('*')
    .order('snapshot_at', { ascending: false })
    .limit(11)  // one per sector

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data ?? [])
}
