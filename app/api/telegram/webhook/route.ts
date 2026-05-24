import type { NextRequest } from 'next/server'
import { handleTelegramCommand, sendTelegramMessage } from '@/lib/telegram'

export async function POST(request: NextRequest) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET
  if (secret) {
    const token = request.headers.get('x-telegram-bot-api-secret-token')
    if (token !== secret) return Response.json({ ok: false }, { status: 403 })
  }

  try {
    const body = await request.json()
    const text: string = body?.message?.text ?? ''

    if (text.startsWith('/')) {
      const reply = await handleTelegramCommand(text.split(' ')[0])
      await sendTelegramMessage(reply)
    }

    return Response.json({ ok: true })
  } catch (err) {
    console.error('telegram webhook error:', err)
    return Response.json({ ok: true })  // Always 200 to Telegram
  }
}
