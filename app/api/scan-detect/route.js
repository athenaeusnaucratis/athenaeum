import Anthropic from '@anthropic-ai/sdk'
import { checkScanImage } from '@/lib/scan-image.mjs'
import { AI_MODEL, AI_THINKING, replyText } from '@/lib/ai-model.mjs'

// Time limit in seconds on Vercel: one short Claude answer about an image.
export const maxDuration = 60

export async function POST(request) {
  // Created per request, not at import: the key is Production-only, and an
  // import-time client without it breaks Preview builds.
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: 'ANTHROPIC_API_KEY not configured' }, { status: 500 })
  }
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  // Size and shape are checked before anything is sent to Claude (lib/scan-image.mjs).
  const checked = checkScanImage(await request.json().catch(() => null))
  if (checked.error) return Response.json({ error: checked.error }, { status: 400 })
  const { base64, width, height } = checked

  let msg
  try {
    msg = await client.messages.create({
      model: AI_MODEL,
      thinking: AI_THINKING,
      max_tokens: 300,
      messages: [{
        role: 'user',
        content: [
          {
            type: 'image',
            source: { type: 'base64', media_type: 'image/jpeg', data: base64 },
          },
          {
            type: 'text',
            text: `This photo contains a book. Identify the 4 corners of the book cover in pixel coordinates. The image is ${width}x${height} pixels. Return ONLY a JSON array of 4 objects in order: top-left, top-right, bottom-right, bottom-left. Each object has x and y properties. Example: [{"x":50,"y":30},{"x":580,"y":25},{"x":590,"y":800},{"x":45,"y":810}]. If no book is visible, return the 4 corners of the image with 5% margin.`,
          },
        ],
      }],
    })
  } catch (e) {
    console.error('scan-detect: Claude request failed', e?.status, e?.message)
    return Response.json({ error: 'Corner detection is unavailable just now' }, { status: 502 })
  }

  const text = replyText(msg)
  const match = text.match(/\[[\s\S]*\]/)
  if (!match) {
    const m = 0.05
    return Response.json({
      corners: [
        { x: width * m, y: height * m },
        { x: width * (1 - m), y: height * m },
        { x: width * (1 - m), y: height * (1 - m) },
        { x: width * m, y: height * (1 - m) },
      ],
    })
  }

  try {
    const corners = JSON.parse(match[0])
    if (corners.length === 4 && corners.every(c => typeof c.x === 'number' && typeof c.y === 'number')) {
      return Response.json({ corners })
    }
  } catch (e) {
    console.error('scan-detect: corners were not valid JSON', e?.message)
  }

  const m = 0.05
  return Response.json({
    corners: [
      { x: width * m, y: height * m },
      { x: width * (1 - m), y: height * m },
      { x: width * (1 - m), y: height * (1 - m) },
      { x: width * m, y: height * (1 - m) },
    ],
  })
}
