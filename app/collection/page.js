import { supabase } from '@/lib/supabase'
import { readList } from '@/lib/read-result.mjs'
import BookList from '@/app/components/BookList'
import PageShell from '@/app/components/PageShell'
import PageBand from '@/app/components/PageBand'
import { canonical } from '@/lib/seo.mjs'
import { getAiEstimatedIds } from '@/lib/books'
import { readAll } from '@/lib/read-all.mjs'

export const metadata = {
  title: "The Books",
  description: "Every volume on the shelves, newest arrivals first.",
  alternates: { canonical: canonical("/collection") },
}

export const revalidate = 3600

export default async function CollectionPage() {
  const aiIds = await getAiEstimatedIds()
  // Paged past the 1000-row cap (lib/read-all.mjs); id breaks ties between equal dates.
  const rows = readList(await readAll(() => supabase
    .from('books')
    .select(`
      id,
      title,
      subtitle,
      publication_year,
      estimated_value_usd,
      language,
      condition,
      format,
      isbn_13,
      isbn_10,
      cover_image_url,
      created_at,
      authors:book_authors(
        authors(full_name)
      )
    `)
    .order('created_at', { ascending: false })
    .order('id')), 'books')
  const books = rows.map(b => ({ ...b, ai_estimate: aiIds.has(b.id) }))

  const years = books.map(b => b.publication_year).filter(y => Number.isInteger(y) && y > 0)
  const oldest = years.length ? Math.min(...years) : '—'
  // Header mosaic: the most valuable volumes first.
  const covers = books
    .filter(b => b.cover_image_url)
    .sort((a, b) => (b.estimated_value_usd ?? 0) - (a.estimated_value_usd ?? 0))
    .slice(0, 36) // the band shows 9 columns × 4 tiles
    .map(b => b.cover_image_url)

  return (
    <PageShell active="/collection">
      <PageBand
        eyebrow="The Collection"
        title={<>The <em>Books</em></>}
        subtitle="Every volume on the shelves, newest arrivals first."
        meta={`${books.length} volumes${oldest !== '—' ? ` · ${oldest} to today` : ''}`}
        images={covers}
      />

      <BookList books={books} />
    </PageShell>
  )
}
