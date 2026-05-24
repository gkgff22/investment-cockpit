import ky from 'ky'
import { createServiceClient } from '@/lib/supabase'

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN!
const CHAT_ID = process.env.TELEGRAM_CHAT_ID!
const BASE = `https://api.telegram.org/bot${BOT_TOKEN}`

export async function sendTelegramMessage(text: string): Promise<void> {
  await ky.post(`${BASE}/sendMessage`, {
    json: { chat_id: CHAT_ID, text, parse_mode: 'Markdown' },
    timeout: 10000,
  })
}

export async function handleTelegramCommand(command: string): Promise<string> {
  const supabase = createServiceClient()

  if (command === '/portfolio' || command.startsWith('/portfolio ')) {
    const { data: holdings } = await supabase
      .from('holdings')
      .select('ticker, shares, cost_basis, current_price')
      .order('ticker')

    if (!holdings?.length) return 'No holdings found. Import a CSV first.'

    const totalValue = holdings.reduce((sum, h) =>
      sum + (h.current_price ?? h.cost_basis) * h.shares, 0)
    const totalCost = holdings.reduce((sum, h) => sum + h.cost_basis * h.shares, 0)
    const totalPL = totalValue - totalCost
    const totalPLPct = totalCost > 0 ? (totalPL / totalCost * 100).toFixed(1) : '0'

    const lines = holdings.slice(0, 5).map(h => {
      const val = (h.current_price ?? h.cost_basis) * h.shares
      const pl = ((h.current_price ?? h.cost_basis) - h.cost_basis) / h.cost_basis * 100
      return `${h.ticker}: $${val.toFixed(0)} (${pl >= 0 ? '+' : ''}${pl.toFixed(1)}%)`
    })

    return `*持倉摘要*\n總值: $${totalValue.toFixed(0)}\n損益: ${totalPL >= 0 ? '+' : ''}$${totalPL.toFixed(0)} (${totalPLPct}%)\n\n${lines.join('\n')}`
  }

  if (command === '/news' || command.startsWith('/news ')) {
    const { data: news } = await supabase
      .from('news_items')
      .select('headline, source, published_at, url')
      .order('published_at', { ascending: false })
      .limit(5)

    if (!news?.length) return '目前沒有新聞。'

    return news.map(n =>
      `• *${n.headline}*\n  ${n.source} · [連結](${n.url})`
    ).join('\n\n')
  }

  if (command === '/alerts' || command.startsWith('/alerts ')) {
    const { data: alerts } = await supabase.from('alerts').select('type, enabled, last_fired_at')
    if (!alerts?.length) return '沒有設定的警報。'
    return alerts.map(a =>
      `${a.enabled ? '🟢' : '⚫'} ${a.type} ${a.last_fired_at ? `· 上次觸發 ${a.last_fired_at.split('T')[0]}` : ''}`
    ).join('\n')
  }

  return `可用指令：\n/portfolio — 持倉摘要\n/news — 最新新聞\n/alerts — 警報狀態`
}
