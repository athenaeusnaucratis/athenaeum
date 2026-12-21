import { withRevalidate } from '@/lib/revalidate'
import { supabase, supabaseAdmin } from '@/lib/supabase'
import { normalizeLanguage, parseYear } from '@/lib/books'
import { findOrCreate, cleanName } from '@/lib/find-or-create.mjs'
import { fileAs } from '@/lib/author-sort.mjs'
import { errorResponse } from '@/lib/api-error.mjs'
import { sameTitle, fillBlanks } from '@/lib/title-match.mjs'
import { AI_MODEL, AI_THINKING, replyText } from '@/lib/ai-model.mjs'

// Time limit in seconds on Vercel: catalogue lookups and one short Claude answer.
export const maxDuration = 60

// Every source fills only fields still blank (fillBlanks). A source found by the
// book's own ISBN may fill edition fields (ISBN, year, pages, publisher, cover); a
// source found by title alone may not, since the same title can be another edition.

function extractFromGoogleBooks(item) {
  return {
    title: item.title || null,
    subtitle: item.subtitle || null,
    author: item.authors?.[0] || null,
    publisher: item.publisher || null,
    publication_year: parseYear(item.publishedDate),
    page_count: item.pageCount || null,
    language: item.language || null,
    cover_image_url: item.imageLinks?.thumbnail?.replace('http:', 'https:') || null,
    isbn_13: item.industryIdentifiers?.find(i => i.type === 'ISBN_13')?.identifier || null,
    isbn_10: item.industryIdentifiers?.find(i => i.type === 'ISBN_10')?.identifier || null,
    description: item.description || null,
  }
}

async function lookupMetadata(isbn, title) {
  let result = {}
  const sources = []
  const keyedBy = isbn ? 'isbn' : 'title'

  // Helper: fetch Open Library work details (description, covers)
  async function fetchOLWork(workKey) {
    try {
      const workRes = await fetch(`https://openlibrary.org${workKey}.json`, { cache: 'no-store' })
      if (!workRes.ok) return null
      return await workRes.json()
    } catch { return null }
  }

  // 1. Open Library by ISBN (most reliable, no rate limits)
  if (isbn) {
    try {
      const res = await fetch(`https://openlibrary.org/isbn/${isbn}.json`, { cache: 'no-store' })
      if (res.ok) {
        const ol = await res.json()
        const rec = {
          page_count: ol.number_of_pages || null,
          publisher: ol.publishers?.[0] || null,
          publication_year: ol.publish_date ? parseYear(ol.publish_date) : null,
          cover_image_url: ol.covers?.[0] ? `https://covers.openlibrary.org/b/id/${ol.covers[0]}-M.jpg` : null,
          isbn_13: ol.isbn_13?.[0] || null,
          isbn_10: ol.isbn_10?.[0] || null,
        }

        if (ol.authors?.[0]?.key) {
          try {
            const authorRes = await fetch(`https://openlibrary.org${ol.authors[0].key}.json`)
            const authorData = await authorRes.json()
            rec.author = authorData.name || null
          } catch (e) {
            console.error('Open Library author lookup failed', ol.authors[0].key, e?.message)
          }
        }

        if (ol.works?.[0]?.key) {
          const work = await fetchOLWork(ol.works[0].key)
          if (work) {
            rec.description = typeof work.description === 'string' ? work.description : work.description?.value || null
          }
        }
        result = fillBlanks(result, rec, 'isbn')
        sources.push('open_library')
      }
    } catch (e) { console.error('Open Library ISBN error:', e.message) }
  }

  // 2. Open Library search by title (works without ISBN too)
  if (title) {
    try {
      const res = await fetch(
        `https://openlibrary.org/search.json?title=${encodeURIComponent(title)}&limit=5&fields=key,title,author_name,publisher,first_publish_year,number_of_pages_median,isbn,cover_i,language,subtitle`,
        { cache: 'no-store' }
      )
      if (res.ok) {
        const search = await res.json()
        const match = (search.docs ?? []).find(d => sameTitle(d.title, title))
        if (match) {
          // Found by title: only the work's fields (author, subtitle, language,
          // description) are taken; fillBlanks drops the edition fields.
          const langMap = { eng: 'en', fre: 'fr', spa: 'es', ger: 'de', ita: 'it', jpn: 'ja', chi: 'zh', tur: 'tr', por: 'pt', dut: 'nl', rus: 'ru' }
          result = fillBlanks(result, {
            author: match.author_name?.[0] || null,
            subtitle: match.subtitle || null,
            language: match.language?.[0] ? (langMap[match.language[0]] || match.language[0]) : null,
          }, 'title')

          // Get description from work
          if (!result.description && match.key) {
            const work = await fetchOLWork(match.key)
            if (work) {
              const desc = typeof work.description === 'string' ? work.description : work.description?.value || null
              result = fillBlanks(result, { description: desc }, 'title')
            }
          }
          if (!sources.includes('open_library')) sources.push('open_library')
        }
      }
    } catch (e) { console.error('Open Library search error:', e.message) }
  }

  // 3. Google Books (may be rate-limited, so it's supplementary now)
  const gbQuery = isbn ? `isbn:${isbn}` : title ? `intitle:${encodeURIComponent(title)}` : null
  if (gbQuery) {
    try {
      const res = await fetch(
        `https://www.googleapis.com/books/v1/volumes?q=${gbQuery}&maxResults=3`,
        { cache: 'no-store' }
      )
      if (res.ok) {
        const json = await res.json()
        for (const vol of json.items ?? []) {
          const item = vol.volumeInfo
          if (!item) continue
          const gb = extractFromGoogleBooks(item)
          // For title search, validate match
          if (!isbn && !sameTitle(gb.title, title)) continue
          result = fillBlanks(result, gb, keyedBy)
          sources.push('google_books')
          break
        }
      }
    } catch (e) { console.error('Google Books error:', e.message) }
  }

  // 4. Library of Congress — good for publisher, year, language
  const locQuery = isbn || (title && title.length >= 8 ? title : null)
  if (locQuery && (!result.publisher || !result.publication_year || !result.language)) {
    try {
      const field = isbn ? 'isbn' : 'title'
      const res = await fetch(
        `https://www.loc.gov/books/?q=${field}:${encodeURIComponent(locQuery)}&fo=json&c=1`,
        { cache: 'no-store' }
      )
      if (res.ok) {
        const loc = await res.json()
        const item = !isbn
          ? (loc.results ?? []).find(r => sameTitle(r.title, title))
          : loc.results?.[0]
        if (item) {
          const rec = {}
          if (item.item?.created_published) {
            const parts = item.item.created_published.split(',')
            if (parts.length > 1) {
              const cleaned = parts[0].replace(/[\[\]]/g, '').trim()
              if (cleaned.length > 2) rec.publisher = cleaned
            }
          }
          if (item.date) {
            const year = parseInt(item.date)
            if (year > 1800 && year < 2100) rec.publication_year = year
          }
          const lang = item.language?.[0]
          // The Library of Congress gives the full name ("Swedish"); normalizeLanguage keeps it.
          // Cutting it to two letters stored "sw", "gr", "po" for Swedish, Greek, Polish.
          if (lang) rec.language = normalizeLanguage(lang)
          rec.description = item.description?.[0] || null
          result = fillBlanks(result, rec, keyedBy)
          sources.push('loc')
        }
      }
    } catch (e) { console.error('Library of Congress error:', e.message) }
  }

  // 5. Claude AI enrichment — fill remaining gaps with LLM knowledge
  const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY
  const missingFields = []
  if (!result.description) missingFields.push('description')
  if (!result.subtitle) missingFields.push('subtitle')
  if (!result.author) missingFields.push('author')
  if (!result.language) missingFields.push('language')
  // Edition fields only when the book's ISBN pins the edition (see fillBlanks).
  if (isbn) {
    if (!result.publisher) missingFields.push('publisher')
    if (!result.publication_year) missingFields.push('publication_year')
    if (!result.page_count) missingFields.push('page_count')
  }

  if (ANTHROPIC_KEY && missingFields.length > 0 && (title || isbn)) {
    try {
      const Anthropic = (await import('@anthropic-ai/sdk')).default
      const client = new Anthropic({ apiKey: ANTHROPIC_KEY })

      const known = []
      if (title) known.push(`Title: ${title}`)
      if (isbn) known.push(`ISBN: ${isbn}`)
      if (result.author) known.push(`Author: ${result.author}`)
      if (result.publisher) known.push(`Publisher: ${result.publisher}`)
      if (result.publication_year) known.push(`Year: ${result.publication_year}`)

      const aiRes = await client.messages.create({
        model: AI_MODEL,
        thinking: AI_THINKING,
        max_tokens: 600,
        messages: [{
          role: 'user',
          content: `You are a book reference librarian. Given this cookbook information:
${known.join('\n')}

Provide the following missing fields: ${missingFields.join(', ')}

For "description": write a 2-3 sentence summary of what the book is about, its cuisine focus, and why it's notable. Be factual — if you don't know the book, say so.

Return ONLY a JSON object with the requested fields. Use null for anything you cannot determine with confidence. Example:
{"description": "A comprehensive guide to...", "subtitle": "...", "author": "...", "publisher": "...", "publication_year": 1995, "page_count": 320, "language": "en"}

Return ONLY the JSON, no explanation.`
        }],
      })

      const aiText = replyText(aiRes)
      const jsonMatch = aiText.match(/\{[\s\S]*?\}/)
      if (jsonMatch) {
        const ai = JSON.parse(jsonMatch[0])
        const unknownPattern = /do not recognize|don't recognize|not familiar|cannot determine|cannot provide|not able to|unable to verify|don't know this book|not aware of/i
        const text = v => (v && v !== 'null' ? v : null)
        const hadDescription = !!result.description
        result = fillBlanks(result, {
          description: text(ai.description) && !unknownPattern.test(ai.description) ? ai.description : null,
          subtitle: text(ai.subtitle),
          author: text(ai.author),
          publisher: text(ai.publisher),
          publication_year: parseYear(ai.publication_year),
          // A leading number ("256 pages" → 256); no number → blank, not NaN.
          page_count: (n => Number.isInteger(n) && n > 0 ? n : null)(parseInt(ai.page_count, 10)),
          language: text(ai.language),
        }, keyedBy)
        if (!hadDescription && result.description) result.descriptionByAi = true
        sources.push('claude')
      }
    } catch (e) { console.error('Claude enrichment error:', e.message) }
  }

  // Final normalization: language codes → full names, robust year parse
  if (result.language) result.language = normalizeLanguage(result.language)
  if (result.publication_year) result.publication_year = parseYear(result.publication_year)

  result.source = sources.join('+') || null
  const dataKeys = Object.keys(result).filter(k => k !== 'source' && result[k] != null)
  return dataKeys.length > 0 ? result : null
}

async function _POST(request, { params }) {
  const { id } = await params

  const { data: book } = await supabase
    .from('books')
    .select('id, title, isbn_13, isbn_10, subtitle, publication_year, page_count, language, cover_image_url, description, publisher_id, publishers(name)')
    .eq('id', id)
    .single()

  if (!book) return Response.json({ error: 'Book not found' }, { status: 404 })

  const isbn = book.isbn_13 || book.isbn_10
  const found = await lookupMetadata(isbn, book.title)

  if (!found) {
    return Response.json({
      error: 'No metadata found from any source',
      filled: [], count: 0,
      _debug: { isbn, title: book.title, bookFields: {
        subtitle: book.subtitle, publication_year: book.publication_year,
        page_count: book.page_count, language: book.language,
        description: book.description, publisher: book.publishers?.name,
        isbn_13: book.isbn_13, isbn_10: book.isbn_10,
      }}
    }, { status: 200 })
  }

  // Only fill in blank fields — never overwrite existing data
  const update = {}
  const filled = []

  if (!book.subtitle && found.subtitle) { update.subtitle = found.subtitle; filled.push('subtitle') }
  if (!book.publication_year && found.publication_year) { update.publication_year = found.publication_year; filled.push('year') }
  if (!book.page_count && found.page_count) { update.page_count = found.page_count; filled.push('pages') }
  if (!book.language && found.language) { update.language = found.language; filled.push('language') }
  if (!book.cover_image_url && found.cover_image_url) { update.cover_image_url = found.cover_image_url; filled.push('cover') }
  if (!book.isbn_13 && found.isbn_13) { update.isbn_13 = found.isbn_13; filled.push('isbn_13') }
  if (!book.isbn_10 && found.isbn_10) { update.isbn_10 = found.isbn_10; filled.push('isbn_10') }
  if (!book.description && found.description) {
    update.description = found.description
    update.description_source = found.descriptionByAi ? 'ai' : 'catalogue'
    filled.push('description')
  }

  // Handle publisher (needs resolution)
  if (!book.publishers?.name && found.publisher) {
    const r = await findOrCreate(supabaseAdmin, 'publishers', 'name', found.publisher)
    if (r.error) return errorResponse('/api/books/[id]/metadata', r.error)
    if (r.id) {
      update.publisher_id = r.id
      filled.push('publisher')
    }
  }

  // Handle author: only when the book has no author at all. limit(1), not
  // maybeSingle(): a book with two authors made maybeSingle() return an
  // error and null, and a further author was added.
  if (found.author) {
    const { data: links, error: linkReadError } = await supabaseAdmin
      .from('book_authors')
      .select('author_id')
      .eq('book_id', id)
      .limit(1)
    if (linkReadError) return errorResponse('/api/books/[id]/metadata', linkReadError)

    if (!links?.length) {
      const authorName = cleanName(found.author)
      const r = await findOrCreate(supabaseAdmin, 'authors', 'full_name', authorName, { sort_name: fileAs(authorName) })
      if (r.error) return errorResponse('/api/books/[id]/metadata', r.error)
      if (r.id) {
        const { error: insError } = await supabaseAdmin.from('book_authors').insert({ book_id: id, author_id: r.id, author_order: 1 })
        if (insError) return errorResponse('/api/books/[id]/metadata', insError)
        filled.push('author')
      }
    }
  }

  if (Object.keys(update).length > 0) {
    const { error } = await supabaseAdmin.from('books').update(update).eq('id', id)
    if (error) return errorResponse('/api/books/[id]/metadata', error)
  }

  return Response.json({
    filled, count: filled.length, source: found.source,
    _debug: {
      foundFields: Object.keys(found).filter(k => k !== 'source' && found[k] != null),
      bookBlanks: [
        !book.subtitle && 'subtitle',
        !book.publication_year && 'year',
        !book.page_count && 'pages',
        !book.language && 'language',
        !book.description && 'description',
        !book.isbn_13 && 'isbn_13',
        !book.isbn_10 && 'isbn_10',
        !book.publishers?.name && 'publisher',
      ].filter(Boolean),
    }
  })
}

export const POST = withRevalidate(_POST)
