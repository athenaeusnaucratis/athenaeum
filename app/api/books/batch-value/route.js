import { withRevalidate } from '@/lib/revalidate'
import { supabase, supabaseAdmin } from '@/lib/supabase'
import { lookupBookPrice } from '@/lib/pricing'
import { batchIds, priceArgs, savePrice } from '@/lib/save-price.mjs'
import { bookPriceInfo, PRICE_BOOK_COLUMNS } from '@/lib/price-info.mjs'
import { readJson } from '@/lib/body.mjs'

// Time limit in seconds on Vercel: up to 25 books in a row, each with eBay, AbeBooks and possibly Claude.
export const maxDuration = 300

// Looks up and saves prices for up to MAX_BATCH books (lib/save-price.mjs), each
// saved exactly as the single lookup saves it: value, history row and per-source rows.
async function _POST(request) {
  const read = await readJson(request)
  if (read.error) return read.error
  const { book_ids } = read.body
  const checked = batchIds(book_ids)
  if (checked.error) return Response.json({ error: checked.error }, { status: 400 })

  const { data: books, error: readError } = await supabase
    .from('books').select(`id, ${PRICE_BOOK_COLUMNS}`).in('id', checked.ids)
  if (readError) {
    console.error('book read for batch price lookup failed', readError.message)
    return Response.json({ error: 'Could not read the books' }, { status: 500 })
  }
  if (!books?.length) return Response.json({ error: 'No books found' }, { status: 404 })

  const results = []
  for (const book of books) {
    const { isbn, title, info } = bookPriceInfo(book)
    const result = await lookupBookPrice(isbn, title, info)

    if (!result) {
      results.push({ id: book.id, title: book.title, value: null, source: null, status: 'not_found' })
    } else {
      const saved = await savePrice(supabaseAdmin, priceArgs(book.id, result))
      results.push({
        id: book.id,
        title: book.title,
        value: saved.error ? null : result.median ?? result.value,
        source: result.source,
        sourceCount: result.sourceCount,
        status: saved.error ? 'not_saved' : 'updated',
        ...(saved.error ? { error: saved.error } : {}),
      })
    }

    // Rate limit between books
    await new Promise(r => setTimeout(r, 500))
  }

  return Response.json({ results })
}

export const POST = withRevalidate(_POST)
