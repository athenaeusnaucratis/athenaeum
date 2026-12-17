import { withRevalidate } from '@/lib/revalidate'
import { supabaseAdmin } from '@/lib/supabase'
import { deleteBook } from '@/lib/books'
import { findOrCreate, cleanName } from '@/lib/find-or-create.mjs'
import { fileAs } from '@/lib/author-sort.mjs'
import { cleanIsbn } from '@/lib/isbn.mjs'
import { nextDescriptionSource } from '@/lib/description-source.mjs'
import { errorResponse } from '@/lib/api-error.mjs'
import { normalizeEdition, normalizePrinting } from '@/lib/edition.mjs'
import { cleanCredits } from '@/lib/credits.mjs'
import { readJson } from '@/lib/body.mjs'
import { readNumberFields } from '@/lib/fields.mjs'
import { toNameList } from '@/lib/name-list.mjs'

async function _DELETE(request, { params }) {
  const { id } = await params
  const { error, filesNotDeleted } = await deleteBook(id)
  if (error) return errorResponse('/api/books/[id]', error)
  return Response.json({ ok: true, files_not_deleted: filesNotDeleted ?? [] })
}

// Resolve every name to an id before anything is written, so a failed lookup
// leaves the book's links as they were. Returns { ids } or { error }.
async function resolveAll(table, names) {
  const ids = []
  for (const raw of names) {
    const name = cleanName(raw)
    if (!name) continue
    const r = await findOrCreate(supabaseAdmin, table, 'full_name', name, { sort_name: fileAs(name) })
    if (r.error) return { error: r.error }
    if (r.id && !ids.includes(r.id)) ids.push(r.id)
  }
  return { ids }
}

async function _PATCH(request, { params }) {
  const { id } = await params
  const read = await readJson(request)
  if (read.error) return read.error
  const fields = read.body

  // Year and page count: a whole number or blank; anything else is refused (lib/fields.mjs).
  const nums = readNumberFields(fields, { publication_year: 'year', page_count: 'int' })
  if (nums.error) return Response.json({ error: nums.error }, { status: 400 })

  // Edition and printing are on fixed lists (lib/edition.mjs). A value is read onto
  // its list ("First Edition" → "1st"); one that names nothing on it is refused.
  for (const [key, normalize, label] of [['edition', normalizeEdition, 'Edition'], ['printing_number', normalizePrinting, 'Printing']]) {
    if (fields[key] === undefined || fields[key] === null || fields[key] === '') continue
    const value = normalize(fields[key])
    if (!value) return Response.json({ error: `${label} "${fields[key]}" is not on the list.` }, { status: 400 })
    fields[key] = value
  }

  // The full credits list (lib/credits.mjs): checked and tidied, or refused.
  let credits
  if (fields.credits !== undefined) {
    const r = cleanCredits(fields.credits ?? [])
    if (r.error) return Response.json({ error: r.error }, { status: 400 })
    credits = r.value
  }

  // ISBNs: clean any that were sent, refuse a malformed one, and refuse one
  // that another book already has. Only a changed value is checked, so the
  // known same-ISBN copies can still be edited.
  const isbnUpdate = {}
  for (const [key, kind] of [['isbn_13', 13], ['isbn_10', 10]]) {
    if (fields[key] === undefined) continue
    const r = cleanIsbn(fields[key], kind)
    if (r.error) return Response.json({ error: r.error }, { status: 400 })
    isbnUpdate[key] = r.value
  }
  if (Object.keys(isbnUpdate).length) {
    const { data: current, error: curError } = await supabaseAdmin
      .from('books').select('isbn_13, isbn_10').eq('id', id).maybeSingle()
    if (curError) return errorResponse('/api/books/[id]', curError)
    if (!current) return Response.json({ error: 'Book not found' }, { status: 404 })
    const changed = Object.entries(isbnUpdate)
      .filter(([k, v]) => v && v !== current[k])
      .map(([, v]) => v)
    if (changed.length) {
      const filter = changed.flatMap(v => [`isbn_13.eq.${v}`, `isbn_10.eq.${v}`]).join(',')
      const { data: rows, error: dupError } = await supabaseAdmin
        .from('books').select('id, title').or(filter).neq('id', id).limit(1)
      if (dupError) return errorResponse('/api/books/[id]', dupError)
      if (rows?.[0]) {
        return Response.json({
          error: `This ISBN already exists: "${rows[0].title}"`,
          duplicate_id: rows[0].id,
        }, { status: 409 })
      }
    }
  }

  // Publisher, authors and chefs are all resolved before any write.
  let publisher_id = undefined
  if (fields.publisher !== undefined) {
    const r = await findOrCreate(supabaseAdmin, 'publishers', 'name', fields.publisher)
    if (r.error) return errorResponse('/api/books/[id]', r.error)
    publisher_id = r.id // null when the field was cleared
  }

  let authorNames = null
  if (Array.isArray(fields.authors)) authorNames = fields.authors
  else if (fields.author !== undefined) authorNames = fields.author ? [fields.author] : [] // legacy single-author path
  let authorIds = null
  if (authorNames) {
    const r = await resolveAll('authors', authorNames)
    if (r.error) return errorResponse('/api/books/[id]', r.error)
    authorIds = r.ids
  }

  let chefIds = null
  if (Array.isArray(fields.chefs)) {
    const r = await resolveAll('chefs', fields.chefs)
    if (r.error) return errorResponse('/api/books/[id]', r.error)
    chefIds = r.ids
  }

  // Only update fields explicitly present in the payload. Fields set to '' are treated
  // as a clear-to-null; missing fields (undefined) are left untouched. This prevents
  // stale form state or partial callers from wiping unrelated values.
  const asText = v => v !== undefined ? (v || null) : undefined
  const asBool = v => v !== undefined ? !!v : undefined

  const update = {
    title: cleanName(fields.title) || undefined, // never null title
    subtitle: fields.subtitle !== undefined ? (cleanName(fields.subtitle) || null) : undefined,
    isbn_13: isbnUpdate.isbn_13,
    isbn_10: isbnUpdate.isbn_10,
    publication_year: nums.values.publication_year,
    edition: asText(fields.edition),
    printing_number: asText(fields.printing_number),
    page_count: nums.values.page_count,
    format: asText(fields.format),
    language: asText(fields.language),
    country_of_origin: asText(fields.country_of_origin),
    condition: asText(fields.condition),
    location: asText(fields.location),
    photographer: asText(fields.photographer),
    designer: asText(fields.designer),
    illustrator: asText(fields.illustrator),
    editor: asText(fields.editor),
    food_stylist: asText(fields.food_stylist),
    cover_photographer: asText(fields.cover_photographer),
    cover_designer: asText(fields.cover_designer),
    art_director: asText(fields.art_director),
    text_by: asText(fields.text_by),
    is_signed: asBool(fields.is_signed),
    signed_notes: asText(fields.signed_notes),
    original_language: asText(fields.original_language),
    // A list of names (text[]); typed text splits on ";" only (lib/name-list.mjs).
    translators: fields.translators !== undefined ? (toNameList(fields.translators).length ? toNameList(fields.translators) : null) : undefined,
    credits,
    dimensions: asText(fields.dimensions),
    cover_image_url: asText(fields.cover_image_url),
    description: asText(fields.description),
    notes: asText(fields.notes),
  }

  if (publisher_id !== undefined) update.publisher_id = publisher_id

  // Record how a changed description was written (lib/description-source.mjs).
  // ai_draft is the Claude draft the editor last fetched, if any.
  if (fields.description !== undefined) {
    const { data: cur, error: descError } = await supabaseAdmin
      .from('books').select('description').eq('id', id).maybeSingle()
    if (descError) return errorResponse('/api/books/[id]', descError)
    const source = nextDescriptionSource({ stored: cur?.description, saved: fields.description, aiDraft: fields.ai_draft })
    if (source !== undefined) update.description_source = source
  }

  Object.keys(update).forEach(k => update[k] === undefined && delete update[k])

  // The book row is written first: the database refuses a bad value here (an unknown
  // condition, say) before any link has changed. The two link lists come after.
  // Not one transaction: if a link write fails, the row is saved and the old links stay;
  // the error is returned and saving again repeats the same writes.
  const { error } = await supabaseAdmin
    .from('books')
    .update(update)
    .eq('id', id)

  if (error) return errorResponse('/api/books/[id]', error)

  // Each list is replaced in one database transaction (set_book_authors,
  // set_book_chefs in db/migrations/20261212130000_book_link_functions.sql):
  // a failure leaves the book's old authors or chefs in place.
  if (authorIds) {
    const { error: linkError } = await supabaseAdmin.rpc('set_book_authors', { p_book_id: id, p_author_ids: authorIds })
    if (linkError) return errorResponse('/api/books/[id]', linkError)
  }

  if (chefIds) {
    const { error: linkError } = await supabaseAdmin.rpc('set_book_chefs', { p_book_id: id, p_chef_ids: chefIds })
    if (linkError) return errorResponse('/api/books/[id]', linkError)
  }

  return Response.json({ ok: true, description_source: update.description_source })
}

export const DELETE = withRevalidate(_DELETE)
export const PATCH = withRevalidate(_PATCH)
