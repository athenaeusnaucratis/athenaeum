import { withRevalidate } from '@/lib/revalidate'
import { insertBook } from '@/lib/books'
import { supabase } from '@/lib/supabase'
import { cleanIsbn } from '@/lib/isbn.mjs'
import { errorResponse } from '@/lib/api-error.mjs'
import { cleanCredits } from '@/lib/credits.mjs'
import { readJson } from '@/lib/body.mjs'
import { readNumberFields } from '@/lib/fields.mjs'

async function _POST(request) {
  const read = await readJson(request)
  if (read.error) return read.error
  const fields = read.body

  // Year and page count: a whole number or blank; anything else is refused (lib/fields.mjs).
  const nums = readNumberFields(fields, { publication_year: 'year', page_count: 'int' })
  if (nums.error) return Response.json({ error: nums.error }, { status: 400 })
  Object.assign(fields, nums.values)

  // Clean both ISBNs before they are saved or used in a filter. Only digits
  // (and a final X for ISBN-10) survive, so nothing typed here can change the
  // meaning of the .or() filter below.
  const isbn13 = cleanIsbn(fields.isbn_13, 13)
  const isbn10 = cleanIsbn(fields.isbn_10, 10)
  const bad = isbn13.error || isbn10.error
  if (bad) return Response.json({ error: bad }, { status: 400 })
  fields.isbn_13 = isbn13.value
  fields.isbn_10 = isbn10.value

  // The full credits list, from a copyright-page scan on the Add form: checked
  // and tidied as PATCH does (lib/credits.mjs), or refused.
  if (fields.credits !== undefined) {
    const r = cleanCredits(fields.credits ?? [])
    if (r.error) return Response.json({ error: r.error }, { status: 400 })
    fields.credits = r.value
  }

  // Check for duplicate ISBN. limit(1), not maybeSingle(): maybeSingle returns
  // an error when two rows already share the ISBN, and the check then passed.
  const isbns = [isbn13.value, isbn10.value].filter(Boolean)
  if (isbns.length) {
    const filter = isbns.flatMap(v => [`isbn_13.eq.${v}`, `isbn_10.eq.${v}`]).join(',')
    const { data: rows, error: lookupError } = await supabase
      .from('books')
      .select('id, title')
      .or(filter)
      .limit(1)
    if (lookupError) return errorResponse('/api/books', lookupError)

    const existing = rows?.[0]
    if (existing) {
      return Response.json({
        error: `This ISBN already exists: "${existing.title}"`,
        duplicate_id: existing.id,
      }, { status: 409 })
    }
  }

  const { data, error } = await insertBook(fields)
  if (error) return errorResponse('/api/books', error)
  return Response.json({ id: data.id }, { status: 201 })
}

export const POST = withRevalidate(_POST)
