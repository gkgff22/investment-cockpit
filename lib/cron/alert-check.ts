import { createServiceClient } from '@/lib/supabase'
import { sendTelegramMessage } from '@/lib/telegram'

const COOLDOWN_MS = 4 * 60 * 60 * 1000  // 4 hours

function isCooledDown(lastFiredAt: string | null): boolean {
  if (!lastFiredAt) return true
  return Date.now() - new Date(lastFiredAt).getTime() > COOLDOWN_MS
}

async function fireAlert(supabase: ReturnType<typeof createServiceClient>, alertId: string, message: string) {
  await sendTelegramMessage(message)
  await supabase.from('alerts').update({ last_fired_at: new Date().toISOString() }).eq('id', alertId)
}

export async function runAlertCheck(): Promise<{ fired: number }> {
  const supabase = createServiceClient()
  let fired = 0

  const { data: alerts } = await supabase.from('alerts').select('*').eq('enabled', true)
  if (!alerts?.length) return { fired: 0 }

  const { data: holdings } = await supabase
    .from('holdings')
    .select('ticker, current_price, cost_basis, shares')

  // 1. Price drop alert
  const priceDropAlert = alerts.find(a => a.type === 'price_drop')
  if (priceDropAlert && isCooledDown(priceDropAlert.last_fired_at)) {
    const threshold = (priceDropAlert.condition as { threshold: number }).threshold ?? -0.03

    for (const holding of holdings ?? []) {
      if (!holding.current_price) continue
      const dayChangePct = (holding.current_price - holding.cost_basis) / holding.cost_basis
      if (dayChangePct <= threshold) {
        const pct = (dayChangePct * 100).toFixed(1)
        await fireAlert(supabase, priceDropAlert.id,
          `⚠️ ${holding.ticker} ${pct}% · 現價 $${holding.current_price.toFixed(2)}`
        )
        fired++
      }
    }
  }

  // 2. Earnings eve alert
  const earningsAlert = alerts.find(a => a.type === 'earnings_eve')
  if (earningsAlert && isCooledDown(earningsAlert.last_fired_at)) {
    const hoursWindow = (earningsAlert.condition as { hours_before: number }).hours_before ?? 24
    const windowEnd = new Date(Date.now() + hoursWindow * 3600 * 1000)
    const today = new Date().toISOString().split('T')[0]
    const windowDate = windowEnd.toISOString().split('T')[0]

    const { data: events } = await supabase
      .from('events_calendar')
      .select('*')
      .eq('type', 'earnings')
      .eq('notified', false)
      .gte('event_date', today)
      .lte('event_date', windowDate)

    for (const event of events ?? []) {
      await fireAlert(supabase, earningsAlert.id,
        `📊 ${event.title} · ${event.event_date}`
      )
      await supabase.from('events_calendar').update({ notified: true }).eq('id', event.id)
      fired++
    }
  }

  // 3. Sector crowding new high
  const sectorAlert = alerts.find(a => a.type === 'sector_high')
  if (sectorAlert && isCooledDown(sectorAlert.last_fired_at)) {
    const threshold = (sectorAlert.condition as { percentile_threshold: number }).percentile_threshold ?? 90

    const { data: sectors } = await supabase
      .from('sector_data')
      .select('*')
      .gte('percentile', threshold)
      .order('snapshot_at', { ascending: false })
      .limit(11)

    for (const sector of sectors ?? []) {
      await fireAlert(supabase, sectorAlert.id,
        `🌡 ${sector.sector} 板塊擁擠度 ${sector.percentile}分位 · 注意降低曝險`
      )
      fired++
    }
  }

  // 4. FED eve alert
  const fedAlert = alerts.find(a => a.type === 'fed_eve')
  if (fedAlert && isCooledDown(fedAlert.last_fired_at)) {
    const hoursWindow = (fedAlert.condition as { hours_before: number }).hours_before ?? 48
    const windowEnd = new Date(Date.now() + hoursWindow * 3600 * 1000)
    const today = new Date().toISOString().split('T')[0]
    const windowDate = windowEnd.toISOString().split('T')[0]

    const { data: events } = await supabase
      .from('events_calendar')
      .select('*')
      .eq('type', 'fed')
      .eq('notified', false)
      .gte('event_date', today)
      .lte('event_date', windowDate)

    for (const event of events ?? []) {
      await fireAlert(supabase, fedAlert.id,
        `🏦 ${event.title} · ${event.event_date}`
      )
      await supabase.from('events_calendar').update({ notified: true }).eq('id', event.id)
      fired++
    }
  }

  return { fired }
}
