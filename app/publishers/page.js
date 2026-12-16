import { supabase } from '@/lib/supabase'
import { readList } from '@/lib/read-result.mjs'
import PageShell from '@/app/components/PageShell'
import PageBand from '@/app/components/PageBand'
import AuthorIndex from '@/app/components/AuthorIndex'
import { publisherFiling } from '@/lib/publisher-sort.mjs'
import { filingLetter } from '@/lib/author-sort.mjs'
import { canonical } from '@/lib/seo.mjs'
import { readAll } from '@/lib/read-all.mjs'

export const metadata = {
  title: "The Publishers",
  description: "The houses that printed the books on the shelves.",
  alternates: { canonical: canonical("/publishers") },
}

export const revalidate = 3600

const FEATURED_MIN_BOOKS = 5
const FEATURED_MAX = 10

export default async function PublishersPage() {
  const publishers = readList(await readAll(() => supabase
    .from('publishers')
    .select('id, name, books(id, title, publication_year, cover_image_url, estimated_value_usd)')
    .order('id')), 'publishers')

  const byValue = (x, y) => (Number(y.estimated_value_usd) || 0) - (Number(x.estimated_value_usd) || 0)
    || (y.publication_year || 0) - (x.publication_year || 0)

  // Publishers with at least one book on the shelves; the most valuable book stands for them.
  const entries = (publishers ?? [])
    .map(p => {
      const books = [...(p.books ?? [])].sort(byValue)
      const filed = publisherFiling(p.name)
      return {
        id: p.id,
        name: filed,
        filed,
        letter: filingLetter(filed),
        bookCount: books.length,
        notableTitle: books[0]?.title ?? '',
        notableYear: books[0]?.publication_year ?? null,
        covers: books.map(b => b.cover_image_url).filter(Boolean).slice(0, 3),
      }
    })
    .filter(p => p.bookCount > 0 && p.filed)
    .sort((x, y) => x.filed.localeCompare(y.filed, 'en', { sensitivity: 'base' }))

  const featured = entries
    .filter(p => p.bookCount >= FEATURED_MIN_BOOKS)
    .sort((x, y) => y.bookCount - x.bookCount || x.filed.localeCompare(y.filed))
    .slice(0, FEATURED_MAX)

  const allBooks = (publishers ?? []).flatMap(p => p.books ?? [])
  const covers = [
    ...featured.flatMap(p => p.covers),
    ...allBooks.filter(b => b.cover_image_url).sort(byValue).map(b => b.cover_image_url),
  ].slice(0, 60)

  return (
    <PageShell active="/publishers">
      <PageBand
        eyebrow="Browse by"
        title={<>The <em>Publishers</em></>}
        subtitle="The houses that printed the books on the shelves."
        meta={`${entries.length} publishers · ${allBooks.length} books`}
        images={covers}
      />
      <AuthorIndex authors={entries} featured={featured} hrefBase="/publishers" anchor="publishers"
        noun="publisher" invert={false} />
    </PageShell>
  )
}
