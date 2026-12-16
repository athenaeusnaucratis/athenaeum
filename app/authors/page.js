import { supabase } from '@/lib/supabase'
import { readList } from '@/lib/read-result.mjs'
import PageShell from '@/app/components/PageShell'
import PageBand from '@/app/components/PageBand'
import AuthorIndex from '@/app/components/AuthorIndex'
import { filingName, filingLetter } from '@/lib/author-sort.mjs'
import { canonical } from '@/lib/seo.mjs'
import { readAll } from '@/lib/read-all.mjs'

export const metadata = {
  title: "The Authors",
  description: "Cooks, chefs and writers on the shelves, filed by surname.",
  alternates: { canonical: canonical("/authors") },
}

export const revalidate = 3600

const FEATURED_MIN_BOOKS = 3
const FEATURED_MAX = 10

export default async function AuthorsPage() {
  // Both reads are paged past the 1000-row cap (lib/read-all.mjs).
  const authors = readList(await readAll(() => supabase
    .from('authors')
    .select('id, full_name, sort_name')
    .order('id')), 'authors')

  const bookAuthors = readList(await readAll(() => supabase
    .from('book_authors')
    .select('author_id, books(id, title, publication_year, cover_image_url, estimated_value_usd)')
    .order('book_id').order('author_id')), 'author links')

  const booksBy = {}
  for (const ba of bookAuthors ?? []) {
    if (ba.books) (booksBy[ba.author_id] ||= []).push(ba.books)
  }
  const byValue = (x, y) => (Number(y.estimated_value_usd) || 0) - (Number(x.estimated_value_usd) || 0)
    || (y.publication_year || 0) - (x.publication_year || 0)

  // Authors with at least one book on the shelves; the most valuable book stands for them.
  const entries = (authors ?? [])
    .map(a => {
      const books = (booksBy[a.id] ?? []).sort(byValue)
      const filed = filingName(a.full_name, a.sort_name)
      return {
        id: a.id,
        name: a.full_name || a.sort_name,
        filed,
        letter: filingLetter(filed),
        bookCount: books.length,
        notableTitle: books[0]?.title ?? '',
        notableYear: books[0]?.publication_year ?? null,
        covers: books.map(b => b.cover_image_url).filter(Boolean).slice(0, 3),
      }
    })
    .filter(a => a.bookCount > 0)
    .sort((x, y) => x.filed.localeCompare(y.filed, 'en', { sensitivity: 'base' }))

  const featured = entries
    .filter(a => a.bookCount >= FEATURED_MIN_BOOKS)
    .sort((x, y) => y.bookCount - x.bookCount || x.filed.localeCompare(y.filed))
    .slice(0, FEATURED_MAX)

  // Header mosaic: the featured authors' covers first, then the most valuable of the rest.
  const allBooks = Object.values(booksBy).flat()
  const covers = [
    ...featured.flatMap(a => a.covers),
    ...allBooks.filter(b => b.cover_image_url).sort(byValue).map(b => b.cover_image_url),
  ].slice(0, 60)

  const bookIds = new Set(allBooks.map(b => b.id))

  return (
    <PageShell active="/authors">
      <PageBand
        eyebrow="Browse by"
        title={<>The <em>Authors</em></>}
        subtitle="Cooks, chefs and writers on the shelves, filed by surname."
        meta={`${entries.length} authors · ${bookIds.size} books`}
        images={covers}
      />
      <AuthorIndex authors={entries} featured={featured} />
    </PageShell>
  )
}
