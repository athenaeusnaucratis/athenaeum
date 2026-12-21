import { withRevalidate } from '@/lib/revalidate'
import { getValueHistory } from '@/lib/books'
import { supabase, supabaseAdmin } from '@/lib/supabase'
import { lookupBookPrice } from '@/lib/pricing'
import { priceArgs, manualPriceArgs, savePrice } from '@/lib/save-price.mjs'
import { bookPriceInfo, PRICE_BOOK_COLUMNS } from '@/lib/price-info.mjs'
import { readJson } from '@/lib/body.mjs'

// Time limit in seconds on Vercel: eBay, AbeBooks and up to two Claude estimates for one book.
export const maxDuration = 120

export async function GET(request, { params }) {
  const { id } = await params
  const { data, error } = await getValueHistory(id)
  if (error) {
    console.error('value history read failed', id, error.message)
    return Response.json({ error: 'Could not read the price history' }, { status: 500 })
  }
  return Response.json(data)
}

async function _POST(request, { params }) {
  const { id } = await params
  const read = await readJson(request)
  if (read.error) return read.error
  const body = read.body

  if (body.action === 'lookup') {
    const { data: book, error: readError } = await supabase
      .from('books').select(PRICE_BOOK_COLUMNS).eq('id', id).maybeSingle()
    if (readError) {
      console.error('book read for price lookup failed', id, readError.message)
      return Response.json({ error: 'Could not read the book' }, { status: 500 })
    }
    if (!book) return Response.json({ error: 'Book not found' }, { status: 404 })

    const { isbn, title, info } = bookPriceInfo(book)
    const result = await lookupBookPrice(isbn, title, info)
    if (!result) return Response.json({ error: 'No price data found', value: null, source: null }, { status: 200 })

    // Value, history row and per-source rows are saved together (lib/save-price.mjs).
    const saved = await savePrice(supabaseAdmin, priceArgs(id, result))
    if (saved.error) return Response.json({ error: saved.error }, { status: saved.status })
    return Response.json(result)
  }

  // Manual value entry: value and history row; the per-source rows stay as they are.
  const saved = await savePrice(supabaseAdmin, manualPriceArgs(id, body.value, body.source))
  if (saved.error) return Response.json({ error: saved.error }, { status: saved.status })
  return Response.json({ ok: true })
}

export const POST = withRevalidate(_POST)
