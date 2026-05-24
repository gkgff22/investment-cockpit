import type { NextRequest } from 'next/server'
import { runSectorFlow } from '@/lib/cron/sector-flow'

export async function GET(request: NextRequest) {
  if (request.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`)
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    return Response.json({ ok: true, ...(await runSectorFlow()) })
  } catch (err) {
    console.error('sector-flow error:', err)
    return Response.json({ error: String(err) }, { status: 500 })
  }
}
