import { aiEstimatedIds } from './ai-estimate.mjs'
import { supabase, supabaseAdmin } from './supabase'
import { findOrCreate, cleanName } from './find-or-create.mjs'
import { fileAs } from './author-sort.mjs'
import { bookFiles } from './book-files.mjs'
import { deleteFromCloudinary } from './cloudinary'
import { normalizeEdition, normalizePrinting } from './edition.mjs'
import { cleanCredits } from './credits.mjs'
import { splitAuthors } from './author-names.mjs'
import { readList } from './read-result.mjs'
import { setPrimary } from './primary-class.mjs'

// Normalize language codes / short forms to the same full-name format used by the UI dropdown.
// Accepts 2-letter (ISO 639-1) or 3-letter (ISO 639-2) codes, or full names in any case.
const LANG_ALIASES = {
  en: 'English', eng: 'English', english: 'English',
  fr: 'French', fre: 'French', fra: 'French', french: 'French',
  de: 'German', ger: 'German', deu: 'German', german: 'German',
  es: 'Spanish', spa: 'Spanish', spanish: 'Spanish',
  it: 'Italian', ita: 'Italian', italian: 'Italian',
  pt: 'Portuguese', por: 'Portuguese', portuguese: 'Portuguese',
  nl: 'Dutch', dut: 'Dutch', nld: 'Dutch', dutch: 'Dutch',
  ru: 'Russian', rus: 'Russian', russian: 'Russian',
  zh: 'Chinese', chi: 'Chinese', zho: 'Chinese', chinese: 'Chinese',
  ja: 'Japanese', jpn: 'Japanese', japanese: 'Japanese',
  ko: 'Korean', kor: 'Korean', korean: 'Korean',
  ar: 'Arabic', ara: 'Arabic', arabic: 'Arabic',
  tr: 'Turkish', tur: 'Turkish', turkish: 'Turkish',
  fa: 'Persian', per: 'Persian', fas: 'Persian', persian: 'Persian',
  he: 'Hebrew', heb: 'Hebrew', hebrew: 'Hebrew',
  el: 'Greek', gre: 'Greek', ell: 'Greek', greek: 'Greek',
  la: 'Latin', lat: 'Latin', latin: 'Latin',
  sv: 'Swedish', swe: 'Swedish', swedish: 'Swedish',
  no: 'Norwegian', nor: 'Norwegian', norwegian: 'Norwegian',
  da: 'Danish', dan: 'Danish', danish: 'Danish',
  fi: 'Finnish', fin: 'Finnish', finnish: 'Finnish',
  pl: 'Polish', pol: 'Polish', polish: 'Polish',
  cs: 'Czech', cze: 'Czech', ces: 'Czech', czech: 'Czech',
  hu: 'Hungarian', hun: 'Hungarian', hungarian: 'Hungarian',
  ro: 'Romanian', rum: 'Romanian', ron: 'Romanian', romanian: 'Romanian',
  th: 'Thai', tha: 'Thai', thai: 'Thai',
  vi: 'Vietnamese', vie: 'Vietnamese', vietnamese: 'Vietnamese',
  id: 'Indonesian', ind: 'Indonesian', indonesian: 'Indonesian',
  hi: 'Hindi', hin: 'Hindi', hindi: 'Hindi',
}

export function normalizeLanguage(raw) {
  if (!raw) return null
  const key = String(raw).trim().toLowerCase()
  if (!key) return null
  return LANG_ALIASES[key] || raw // fall back to whatever was given
}

// Extract a 4-digit year from various date string formats
export function parseYear(raw) {
  if (raw == null || raw === '') return null
  if (typeof raw === 'number') {
    return raw >= 1000 && raw <= 2200 ? Math.floor(raw) : null
  }
  const s = String(raw)
  const m = s.match(/\b(1[0-9]{3}|2[01][0-9]{2})\b/) // 1000-2199
  if (!m) return null
  return parseInt(m[1], 10)
}

export async function insertBook(fields) {
  // Resolve or create publisher and author. A failed lookup stops the save
  // instead of creating another record with the same name.
  const pub = await findOrCreate(supabaseAdmin, 'publishers', 'name', fields.publisher)
  if (pub.error) return { data: null, error: pub.error }
  const publisher_id = pub.id

  // Several authors may come in one field, separated by ";" (lib/author-names.mjs).
  // All are resolved before the book is written.
  const authorIds = []
  for (const name of splitAuthors(fields.author)) {
    const authorName = cleanName(name)
    const auth = await findOrCreate(supabaseAdmin, 'authors', 'full_name', authorName, { sort_name: fileAs(authorName) })
    if (auth.error) return { data: null, error: auth.error }
    if (auth.id && !authorIds.includes(auth.id)) authorIds.push(auth.id)
  }

  const validMethods = new Set(['manual', 'barcode_scan', 'cover_ocr'])
  const capture_method = validMethods.has(fields.capture_method) ? fields.capture_method : 'manual'

  const { data: book, error } = await supabaseAdmin
    .from('books')
    .insert({
      title: cleanName(fields.title) || fields.title,
      subtitle: cleanName(fields.subtitle) || null,
      isbn_13: fields.isbn_13 || null,
      isbn_10: fields.isbn_10 || null,
      publisher_id,
      publication_year: parseYear(fields.publication_year),
      page_count: fields.page_count ? parseInt(fields.page_count) : null,
      dimensions: fields.dimensions || null,
      cover_image_url: fields.cover_image_url || null,
      language: normalizeLanguage(fields.language),
      country_of_origin: fields.country_of_origin || null,
      format: fields.format || null,
      condition: fields.condition || null,
      // Fixed lists (lib/edition.mjs): a value naming nothing on them is not stored.
      printing_number: normalizePrinting(fields.printing_number),
      edition: normalizeEdition(fields.edition),
      description: fields.description || null,
      location: fields.location || null,
      photographer: fields.photographer || null,
      designer: fields.designer || null,
      illustrator: fields.illustrator || null,
      editor: fields.editor || null,
      text_by: fields.text_by || null,
      translators: fields.translators || null,
      cover_photographer: fields.cover_photographer || null,
      food_stylist: fields.food_stylist || null,
      cover_designer: fields.cover_designer || null,
      art_director: fields.art_director || null,
      original_language: normalizeLanguage(fields.original_language),
      // The full credits list (lib/credits.mjs); POST /api/books refuses a bad one first.
      credits: cleanCredits(fields.credits ?? []).value ?? [],
      capture_method,
    })
    .select('id')
    .single()

  if (error || !book) return { error }

  if (authorIds.length) {
    const { error: linkError } = await supabaseAdmin.from('book_authors').insert(
      authorIds.map((author_id, i) => ({ book_id: book.id, author_id, author_order: i + 1 }))
    )
    if (linkError) {
      // Take the new book back out, so saving again doesn't make a second copy
      // (or a "this ISBN already exists" refusal). Its links go with it (on delete cascade).
      const { error: undoError } = await supabaseAdmin.from('books').delete().eq('id', book.id)
      if (undoError) console.error('[insertBook] could not remove the book after a failed author link:', undoError.code, undoError.message)
      return { data: undoError ? book : null, error: linkError }
    }
  }

  return { data: book }
}

export async function getAllBooks() {
  const { data, error } = await supabase
    .from('books')
    .select(`
      id,
      title,
      subtitle,
      publication_year,
      estimated_value_usd,
      authors:book_authors(
        authors(full_name)
      )
    `)
    .order('title')
  return { data, error }
}

// ── Classification (classes + book_classes) ──

export async function getAllClasses() {
  const { data, error } = await supabase
    .from('classes')
    .select('id, notation, name, level, parent_id, description, sort_order')
    .order('sort_order')
  return { data, error }
}

export async function getClassById(id) {
  const { data, error } = await supabase
    .from('classes')
    .select('id, notation, name, level, parent_id, description, sort_order')
    .eq('id', id)
    .maybeSingle()
  return { data, error }
}

export async function getBookClasses(bookId) {
  const { data, error } = await supabase
    .from('book_classes')
    .select('class_id, is_primary, classes(id, notation, name, level, parent_id)')
    .eq('book_id', bookId)
  const rows = (data ?? [])
    .map(bc => bc.classes ? { ...bc.classes, is_primary: bc.is_primary } : null)
    .filter(Boolean)
    .sort((a, b) => (b.is_primary === a.is_primary ? a.notation.localeCompare(b.notation, undefined, { numeric: true }) : b.is_primary ? 1 : -1))
  return { data: rows, error }
}

export async function addBookClass(bookId, classId, isPrimary = false) {
  // As primary: link it (an existing link keeps its flag), then switch the primary (lib/primary-class.mjs).
  const { error } = await supabaseAdmin
    .from('book_classes')
    .upsert(isPrimary ? { book_id: bookId, class_id: classId } : { book_id: bookId, class_id: classId, is_primary: false }, { onConflict: 'book_id,class_id' })
  if (error || !isPrimary) return { error }
  return setPrimary(supabaseAdmin, bookId, classId)
}

export async function removeBookClass(bookId, classId) {
  const { error } = await supabaseAdmin
    .from('book_classes')
    .delete()
    .eq('book_id', bookId)
    .eq('class_id', classId)
  return { error }
}

export async function setPrimaryClass(bookId, classId) {
  // Refuses a class that is not linked; puts the old primary back if the switch fails.
  return setPrimary(supabaseAdmin, bookId, classId)
}

export async function getBooksByClass(classId, { includeDescendants = true } = {}) {
  let classIds = [classId]
  if (includeDescendants) {
    const { data: all } = await supabase.from('classes').select('id, parent_id')
    if (all) {
      const children = new Map()
      for (const c of all) {
        if (!children.has(c.parent_id)) children.set(c.parent_id, [])
        children.get(c.parent_id).push(c.id)
      }
      const stack = [classId]
      const seen = new Set([classId])
      while (stack.length) {
        const next = stack.pop()
        for (const kid of children.get(next) ?? []) {
          if (!seen.has(kid)) { seen.add(kid); stack.push(kid) }
        }
      }
      classIds = [...seen]
    }
  }
  const { data, error } = await supabase
    .from('book_classes')
    .select(`
      is_primary,
      books(
        id, title, subtitle, publication_year, estimated_value_usd, cover_image_url,
        authors:book_authors(authors(full_name))
      )
    `)
    .in('class_id', classIds)
  const seen = new Set()
  const rows = (data ?? [])
    .map(bc => bc.books)
    .filter(Boolean)
    .filter(b => (seen.has(b.id) ? false : (seen.add(b.id), true)))
  return { data: rows, error }
}

// ── Cuisines (separate axis, tag-like) ──

export async function getAllCuisines() {
  const { data, error } = await supabase
    .from('cuisines')
    .select('id, name, sort_order')
    .order('name')
  return { data, error }
}

export async function getCuisineById(id) {
  const { data, error } = await supabase
    .from('cuisines')
    .select('id, name')
    .eq('id', id)
    .single()
  return { data, error }
}

export async function getBookCuisines(bookId) {
  const { data, error } = await supabase
    .from('book_cuisines')
    .select('cuisine_id, cuisines(id, name)')
    .eq('book_id', bookId)
  return { data: data?.map(bc => bc.cuisines).filter(Boolean) ?? [], error }
}

export async function addBookCuisine(bookId, cuisineId) {
  const { error } = await supabaseAdmin
    .from('book_cuisines')
    .upsert({ book_id: bookId, cuisine_id: cuisineId }, { onConflict: 'book_id,cuisine_id' })
  return { error }
}

export async function removeBookCuisine(bookId, cuisineId) {
  const { error } = await supabaseAdmin
    .from('book_cuisines')
    .delete()
    .eq('book_id', bookId)
    .eq('cuisine_id', cuisineId)
  return { error }
}

export async function createCuisine(name) {
  const { data, error } = await supabaseAdmin
    .from('cuisines')
    .insert({ name: cleanName(name) })
    .select('id, name')
    .single()
  return { data, error }
}

export async function getBooksByCuisine(cuisineId) {
  const { data, error } = await supabase
    .from('book_cuisines')
    .select(`
      books(
        id, title, subtitle, publication_year, estimated_value_usd, cover_image_url,
        authors:book_authors(authors(full_name))
      )
    `)
    .eq('cuisine_id', cuisineId)
  return { data: data?.map(bc => bc.books).filter(Boolean), error }
}

export async function getRecentBooks(limit = 5) {
  const { data, error } = await supabase
    .from('books')
    .select(`
      id,
      title,
      cover_image_url,
      estimated_value_usd,
      authors:book_authors(
        authors(full_name)
      )
    `)
    .order('created_at', { ascending: false })
    .limit(limit)
  return { data, error }
}

// The collection's total value. Owner-only: served by /api/stats/value, never
// rendered into the cached home page.
export async function getTotalValue() {
  const { data: books, error } = await supabase
    .from('books')
    .select('estimated_value_usd')
  if (error) return { error }
  const totalValue = (books || []).reduce((sum, b) => sum + (Number(b.estimated_value_usd) || 0), 0)
  return { totalValue }
}

// Public figures for the home page. No total value here: the home page is cached
// and identical for every visitor (see getTotalValue).
export async function getCollectionStats() {
  // A failed read throws (lib/read-result.mjs) rather than caching a home page with no counts.
  const books = readList(await supabase
    .from('books')
    .select('id, language, publication_year'), 'books')

  const totalBooks = books.length
  const languages = new Set(books.map(b => b.language).filter(Boolean)).size
  const years = books.map(b => b.publication_year).filter(Boolean)
  const oldest = years.length ? Math.min(...years) : null

  const chefResult = await supabase
    .from('chefs')
    .select('*', { count: 'exact', head: true })
  readList(chefResult, 'chef count')
  const chefs = chefResult.count || 0

  return { totalBooks, languages, oldest, chefs }
}

// The antiquarian shelf: books printed in or before 1899, oldest first, with their photos.
// Uses the public client so it also works in Preview deployments (no service-role key there).
import { ANTIQUARIAN_LAST_YEAR } from './antiquarian-listing.mjs'
export { ANTIQUARIAN_LAST_YEAR }

export async function getAntiquarianBooks() {
  const { data, error } = await supabase
    .from('books')
    .select('id, title, publication_year, language, cover_image_url, book_images(image_url, sort_order, is_cover)')
    .not('publication_year', 'is', null)
    .lte('publication_year', ANTIQUARIAN_LAST_YEAR)
    .order('publication_year', { ascending: true })
  if (error) return { data: [], error }
  const books = (data || []).map(b => {
    const images = [...(b.book_images || [])].sort((x, y) => (x.sort_order ?? 0) - (y.sort_order ?? 0))
    return {
      id: b.id,
      title: (b.title || '').trim(),
      year: b.publication_year,
      language: b.language,
      // First photo is the title page on every current shelf book; fall back to the cover image.
      plate: images[0]?.image_url || b.cover_image_url || null,
      images: images.map(i => i.image_url).filter(Boolean),
    }
  })
  return { data: books, error: null }
}

// Public fields only: location, read_status, capture_method and metadata are
// private and not granted to the public key. The owner's controls load
// location and read_status from GET /api/books/[id]/private.
// Ids of books whose latest price record is an AI estimate (lib/ai-estimate.mjs).
// value_history can pass PostgREST's 1000-row page, so it is read in pages.
export async function getAiEstimatedIds() {
  const rows = []
  for (let from = 0; ; from += 1000) {
    // A failed page throws: a partial list would drop "AI estimate" labels from cached pages.
    const page = readList(await supabase.from('value_history')
      .select('book_id, source, recorded_at').order('id').range(from, from + 999), 'price history')
    rows.push(...page)
    if (page.length < 1000) break
  }
  return aiEstimatedIds(rows)
}

export async function getBookById(id) {
  const { data, error } = await supabase
    .from('books')
    .select(`
      id,
      title,
      subtitle,
      isbn_13,
      isbn_10,
      publication_year,
      edition,
      printing_number,
      language,
      original_language,
      country_of_origin,
      page_count,
      format,
      dimensions,
      cover_image_url,
      condition,
      editor,
      photographer,
      designer,
      illustrator,
      is_signed,
      signed_notes,
      food_stylist,
      cover_photographer,
      cover_designer,
      art_director,
      text_by,
      translators,
      credits,
      estimated_value_usd,
      value_last_checked,
      contributed_to_ol,
      description,
      description_source,
      notes,
      publishers(id, name),
      authors:book_authors(
        author_order,
        authors(id, full_name)
      )
    `)
    .eq('id', id)
    .maybeSingle()

  // No row: the page answers 404 (it checks !data). Without this return the
  // chef lookup below wrote to null and the page failed with a 500.
  if (error || !data) return { data, error }

  // Chef links are read separately. A failed read is returned as the book's error,
  // so the page throws rather than caching the book without its chefs.
  const { data: chefRows, error: chefError } = await supabase
    .from('book_chefs')
    .select('chef_order, chefs(id, full_name)')
    .eq('book_id', id)
  if (chefError) return { data: null, error: chefError }
  data.chefs = chefRows ?? []

  return { data, error: null }
}

// ── Collections ──

export async function getAllCollections() {
  const { data, error } = await supabase
    .from('collections')
    .select('id, name, description')
    .order('name')
  return { data, error }
}

export async function getCollectionById(id) {
  const { data, error } = await supabase
    .from('collections')
    .select('id, name, description')
    .eq('id', id)
    .maybeSingle()
  return { data, error }
}

export async function getBooksByCollection(collectionId) {
  const { data, error } = await supabase
    .from('book_collections')
    .select(`
      books(
        id, title, subtitle, publication_year, estimated_value_usd, cover_image_url,
        authors:book_authors(authors(full_name))
      )
    `)
    .eq('collection_id', collectionId)
  return { data: data?.map(bc => bc.books).filter(Boolean), error }
}

export async function getBookCollections(bookId) {
  const { data, error } = await supabase
    .from('book_collections')
    .select('collection_id, collections(id, name)')
    .eq('book_id', bookId)
  return { data: data?.map(bc => bc.collections).filter(Boolean) ?? [], error }
}

export async function addBookToCollection(bookId, collectionId) {
  const { error } = await supabaseAdmin
    .from('book_collections')
    .upsert({ book_id: bookId, collection_id: collectionId })
  return { error }
}

export async function removeBookFromCollection(bookId, collectionId) {
  const { error } = await supabaseAdmin
    .from('book_collections')
    .delete()
    .eq('book_id', bookId)
    .eq('collection_id', collectionId)
  return { error }
}

export async function createCollection(name, description) {
  const { data, error } = await supabaseAdmin
    .from('collections')
    .insert({ name: cleanName(name), description: description || null })
    .select('id, name, description')
    .single()
  return { data, error }
}

// ── Value History + Per-Source Prices ──

export async function getBookSourcePrices(bookId) {
  const { data, error } = await supabase
    .from('book_source_prices')
    .select('source, value_usd, listings, low_usd, high_usd, note, checked_at')
    .eq('book_id', bookId)
    .order('value_usd', { ascending: false })
  return { data, error }
}

export async function getValueHistory(bookId) {
  const { data, error } = await supabase
    .from('value_history')
    .select('id, value_usd, source, recorded_at')
    .eq('book_id', bookId)
    .order('recorded_at', { ascending: false })
  return { data, error }
}

// Prices are saved only through lib/save-price.mjs (one transaction: value,
// history row, per-source rows).

export async function updateReadStatus(bookId, status) {
  const { error } = await supabaseAdmin
    .from('books')
    .update({ read_status: status })
    .eq('id', bookId)
  return { error }
}

// ── Authors ──

export async function getAllAuthors() {
  const { data, error } = await supabase
    .from('authors')
    .select('id, full_name, sort_name')
    .order('full_name')
  return { data, error }
}

export async function getAuthorById(id) {
  const { data, error } = await supabase
    .from('authors')
    .select('id, full_name, sort_name, nationality, notes, bio, birth_year, photo_url')
    .eq('id', id)
    .maybeSingle()
  return { data, error }
}

export async function getBooksByAuthor(authorId) {
  const { data, error } = await supabase
    .from('book_authors')
    .select(`
      books(
        id, title, subtitle, publication_year, estimated_value_usd, cover_image_url
      )
    `)
    .eq('author_id', authorId)
  return { data: data?.map(ba => ba.books).filter(Boolean), error }
}

export async function deleteAuthor(authorId) {
  // A failed unlink stops here: the author row is not deleted with links still pointing at it.
  const { error: unlinkError } = await supabaseAdmin.from('book_authors').delete().eq('author_id', authorId)
  if (unlinkError) return { error: unlinkError }
  const { error } = await supabaseAdmin.from('authors').delete().eq('id', authorId)
  return { error }
}

// The fields the author editor (app/components/AuthorEditor.js) sends. Anything
// else in the request body (id, created_at, other columns) is dropped.
const AUTHOR_EDITABLE = ['full_name', 'sort_name', 'nationality', 'birth_year', 'photo_url', 'bio', 'notes']

export async function updateAuthor(authorId, fields) {
  const update = {}
  for (const k of AUTHOR_EDITABLE) if (fields && k in fields) update[k] = fields[k]
  // Names are saved trimmed, inner spaces collapsed; a blank full_name is ignored.
  if ('full_name' in update) {
    update.full_name = cleanName(update.full_name)
    if (!update.full_name) delete update.full_name
  }
  if ('sort_name' in update) update.sort_name = cleanName(update.sort_name) || null
  if (!Object.keys(update).length) return { error: { message: 'No editable author fields in the request.' } }
  const { error } = await supabaseAdmin.from('authors').update(update).eq('id', authorId)
  return { error }
}

export async function deleteBook(bookId) {
  // Read what points at the book's files before the rows go.
  const { data: book, error: bookError } = await supabaseAdmin.from('books').select('cover_image_url').eq('id', bookId).maybeSingle()
  if (bookError) return { error: bookError }
  const { data: images, error: imagesError } = await supabaseAdmin.from('book_images').select('storage_path').eq('book_id', bookId)
  if (imagesError) return { error: imagesError }

  // One delete: every table that points at books (links, photos, prices, price history)
  // has ON DELETE CASCADE, so the database removes those rows in the same statement.
  const { error } = await supabaseAdmin.from('books').delete().eq('id', bookId)
  if (error) return { error }

  // Then the files, only those inside the book's own folder (lib/book-files.mjs).
  // Rows go first: a failed file delete leaves an unused file, never a broken image.
  const files = bookFiles(bookId, { images: images ?? [], coverUrl: book?.cover_image_url })
  const filesNotDeleted = []
  if (files.supabase.length) {
    const { error: removeError } = await supabaseAdmin.storage.from('covers').remove(files.supabase)
    if (removeError) filesNotDeleted.push(...files.supabase)
  }
  for (const id of files.cloudinary) {
    const r = await deleteFromCloudinary(id).catch(e => ({ ok: false, result: e.message }))
    if (!r.ok) filesNotDeleted.push(id)
  }
  return { error: null, filesNotDeleted }
}