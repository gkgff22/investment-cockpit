import type { NextRequest } from 'next/server'
import { runPriceSync } from '@/lib/cron/price-sync'

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const result = await runPriceSync()
    return Response.json({ ok: true, ...result })
  } catch (err) {
    console.error('price-sync error:', err)
    return Response.json({ error: String(err) }, { status: 500 })
  }
}
