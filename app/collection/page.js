import { supabase } from '@/lib/supabase'
import BookList from '@/app/components/BookList'
import PageShell from '@/app/components/PageShell'
import PageBand from '@/app/components/PageBand'

export const revalidate = 3600

export default async function CollectionPage() {
  const { data: books, error } = await supabase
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

  if (error) return <p style={{ padding: '2rem', color: 'red' }}>Error: {error.message}</p>

  // Header figures, from the rows already loaded.
  const languages = new Set(books.map(b => b.language).filter(Boolean)).size
  const authors = new Set(books.flatMap(b => (b.authors || []).map(a => a.authors?.full_name)).filter(Boolean)).size
  const years = books.map(b => b.publication_year).filter(y => Number.isInteger(y) && y > 0)
  const oldest = years.length ? Math.min(...years) : '—'
  const covers = books.map(b => b.cover_image_url).filter(Boolean).slice(0, 60)

  return (
    <PageShell active="/collection">
      <PageBand
        eyebrow="The Collection"
        title={<>The <em>Books</em></>}
        subtitle="Every volume on the shelves, newest arrivals first."
        meta={`${books.length} volumes${oldest !== '—' ? ` · ${oldest} to today` : ''}`}
        stats={[
          { value: books.length, label: 'Volumes' },
          { value: languages, label: 'Languages' },
          { value: authors, label: 'Authors' },
          { value: oldest, label: 'Oldest volume' },
        ]}
        images={covers}
      />

      <BookList books={books} />
    </PageShell>
  )
}
