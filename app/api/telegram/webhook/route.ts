import type { NextRequest } from 'next/server'
import { handleTelegramCommand, sendTelegramMessage } from '@/lib/telegram'

export async function POST(request: NextRequest) {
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
