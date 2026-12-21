import { normalizeLanguage, parseYear } from '@/lib/books'
import { errorResponse } from '@/lib/api-error.mjs'
import { normalizeEdition, normalizePrinting } from '@/lib/edition.mjs'
import { cleanCredits, rolesFromCredits } from '@/lib/credits.mjs'
import { copyrightPrompt } from '@/lib/copyright-scan.mjs'
import { scannedIsbns } from '@/lib/isbn.mjs'
import { authorsFromScan, pagesFromScan, dimensionsFromScan } from '@/lib/scan-values.mjs'
import { AI_MODEL, AI_THINKING, replyText } from '@/lib/ai-model.mjs'
import { namesFromPrinted } from '@/lib/name-list.mjs'
import { joinAuthors } from '@/lib/author-names.mjs'

// Time limit in seconds on Vercel: one Claude answer of up to 4000 tokens.
export const maxDuration = 120

// OCR + Claude extraction from a scanned copyright page.
// No external catalog lookups — extracts strictly what's on the scan.
// Used by the book page (CopyrightPageScanner) and the Add Book form. Nothing is
// saved here; the caller saves what the owner ticks. Owner-only: every API write
// needs the owner's session (proxy.js, lib/write-gate.mjs).

export async function POST(request) {
  const VISION_KEY = process.env.GOOGLE_VISION_API_KEY
  const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY

  if (!ANTHROPIC_KEY) {
    return Response.json({ error: 'ANTHROPIC_API_KEY not configured' }, { status: 500 })
  }

  let formData
  try {
    formData = await request.formData()
  } catch {
    return Response.json({ error: 'Invalid form data' }, { status: 400 })
  }

  const file = formData.get('file')
  if (!file || !file.size) {
    return Response.json({ error: 'No file provided' }, { status: 400 })
  }
  if (file.size > 10 * 1024 * 1024) {
    return Response.json({ error: 'Image too large (max 10MB)' }, { status: 400 })
  }

  const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  const mediaType = file.type || 'image/jpeg'
  if (!validTypes.includes(mediaType)) {
    return Response.json({ error: `Unsupported image type: ${mediaType}` }, { status: 400 })
  }

  let base64
  try {
    const bytes = await file.arrayBuffer()
    base64 = Buffer.from(bytes).toString('base64')
  } catch {
    return Response.json({ error: 'Failed to read image file' }, { status: 500 })
  }

  // Google Vision text detection — copyright pages are text-dense, no web detection needed
  let ocrText = ''
  if (VISION_KEY) {
    try {
      const visionRes = await fetch(
        `https://vision.googleapis.com/v1/images:annotate?key=${VISION_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requests: [{
              image: { content: base64 },
              features: [{ type: 'DOCUMENT_TEXT_DETECTION', maxResults: 1 }],
            }],
          }),
        }
      )
      if (visionRes.ok) {
        const data = await visionRes.json()
        ocrText = data.responses?.[0]?.fullTextAnnotation?.text || ''
      }
    } catch (e) {
      console.error('Vision API error:', e.message)
    }
  }

  try {
    const Anthropic = (await import('@anthropic-ai/sdk')).default
    const client = new Anthropic({ apiKey: ANTHROPIC_KEY })

    const prompt = copyrightPrompt(ocrText)

    const messages = ocrText
      ? [{ role: 'user', content: prompt }]
      : [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } },
            { type: 'text', text: prompt },
          ],
        }]

    const aiRes = await client.messages.create({
      model: AI_MODEL,
      thinking: AI_THINKING,
      max_tokens: 4000, // a full credits list runs to 30 lines and more
      messages,
    })

    const aiText = replyText(aiRes)
    const jsonMatch = aiText.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      return errorResponse('/api/scan-copyright-page: unreadable model output', { message: aiText }, { message: 'Could not read the details from the scan' })
    }

    const extracted = JSON.parse(jsonMatch[0])

    // The full credits list, as printed (lib/credits.mjs). When there is one, the
    // role fields come from it by rule; otherwise from the model's own fields.
    const creditsRead = cleanCredits(Array.isArray(extracted.credits) ? extracted.credits : [])
    const credits = creditsRead.value ?? []
    const roles = credits.length ? rolesFromCredits(credits) : null
    const role = k => (roles ? roles[k] ?? null : extracted[k] || null)

    // Normalize types
    // ISBN-13 only with a right check digit, else worked out from the ISBN-10 (lib/isbn.mjs).
    const isbns = scannedIsbns({ isbn_13: extracted.isbn_13, isbn_10: extracted.isbn_10 })
    const clean = {
      title: extracted.title || null,
      subtitle: extracted.subtitle || null,
      // Several authors as one text, separated by ";" (lib/author-names.mjs).
      author: authorsFromScan(extracted.authors),
      isbn_13: isbns.isbn_13,
      isbn_10: isbns.isbn_10,
      publisher: extracted.publisher || null,
      country_of_origin: extracted.country_of_origin || null,
      publication_year: parseYear(extracted.publication_year),
      // Read onto the fixed lists (lib/edition.mjs); a statement naming nothing on them is left out.
      edition: normalizeEdition(extracted.edition),
      printing_number: normalizePrinting(extracted.printing_number),
      page_count: pagesFromScan(extracted.page_count),
      dimensions: dimensionsFromScan(extracted.dimensions),
      language: normalizeLanguage(extracted.language),
      original_language: normalizeLanguage(extracted.original_language),
      editor: role('editor'),
      text_by: role('text_by'),
      // One text with ";" between names, as author is; a comma splits only
      // between full names (lib/name-list.mjs).
      translators: joinAuthors(namesFromPrinted(role('translators'))) || null,
      photographer: role('photographer'),
      cover_photographer: role('cover_photographer'),
      food_stylist: role('food_stylist'),
      designer: role('designer'),
      cover_designer: role('cover_designer'),
      art_director: role('art_director'),
      illustrator: role('illustrator'),
      credits,
    }

    return Response.json({
      extracted: clean,
      _source: ocrText ? 'vision+claude' : 'claude_vision',
      _ocr_text_length: ocrText.length,
    })
  } catch (e) {
    console.error('Copyright-page scan error:', e.message)
    return errorResponse('/api/scan-copyright-page', e, { message: 'Scan failed', reason: true })
  }
}
