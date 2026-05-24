import { NextRequest } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase'
import type { HoldingWithPL } from '@/types'

export async function GET() {
  const supabase = await createServerSupabaseClient()
  const { data, error } = await supabase
    .from('holdings')
    .select('*')
    .order('ticker')

  if (error) return Response.json({ error: error.message }, { status: 500 })

  const withPL: HoldingWithPL[] = (data ?? []).map(h => {
    const price = h.current_price ?? h.cost_basis
    const market_value = price * h.shares
    const gain_loss = (price - h.cost_basis) * h.shares
    const gain_loss_pct = (price - h.cost_basis) / h.cost_basis * 100
    return { ...h, market_value, gain_loss, gain_loss_pct }
  })

  return Response.json(withPL)
}

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient()
  const body = await request.json()

  const { ticker, company_name, shares, cost_basis, sector } = body
  if (!ticker || !shares || !cost_basis) {
    return Response.json({ error: 'ticker, shares, cost_basis required' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('holdings')
    .insert({ ticker: ticker.toUpperCase(), company_name, shares, cost_basis, sector })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data, { status: 201 })
}
