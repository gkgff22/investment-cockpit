import { NextRequest } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase'
import { parseFirstradeCSV } from '@/lib/utils/csv'

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient()
  const text = await request.text()

  const parsed = parseFirstradeCSV(text)
  if (!parsed.length) {
    return Response.json({ error: 'No valid holdings found in CSV' }, { status: 400 })
  }

  // Delete existing holdings and replace with import
  const { error: deleteError } = await supabase.from('holdings').delete().neq('id', '00000000-0000-0000-0000-000000000000')
  if (deleteError) return Response.json({ error: deleteError.message }, { status: 500 })

  const { error } = await supabase.from('holdings').insert(parsed)
  if (error) return Response.json({ error: error.message }, { status: 500 })

  return Response.json({ imported: parsed.length })
}
