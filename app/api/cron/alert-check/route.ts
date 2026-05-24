import type { NextRequest } from 'next/server'
import { runAlertCheck } from '@/lib/cron/alert-check'

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const result = await runAlertCheck()
    return Response.json({ ok: true, ...result })
  } catch (err) {
    console.error('alert-check error:', err)
    return Response.json({ error: String(err) }, { status: 500 })
  }
}
