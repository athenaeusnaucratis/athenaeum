import { supabase } from '@/lib/supabase'
import { readList } from '@/lib/read-result.mjs'
import PageShell from '@/app/components/PageShell'
import PageBand from '@/app/components/PageBand'
import CoverShelf, { SHELF_CSS } from '@/app/components/CoverShelf'
import { canonical } from '@/lib/seo.mjs'
import { readAll } from '@/lib/read-all.mjs'

export const metadata = {
  title: "The Languages",
  description: "The tongues the books on the shelves were printed in.",
  alternates: { canonical: canonical("/language") },
}

export const revalidate = 3600

// Each language's name in that language, shown under the shelf name. Unknown ones show nothing.
const ENDONYM = {
  English: 'English', French: 'Français', Spanish: 'Español', Turkish: 'Türkçe', Latin: 'Lingua Latina',
  Italian: 'Italiano', German: 'Deutsch', Portuguese: 'Português', Catalan: 'Català', Dutch: 'Nederlands',
  Greek: 'Ελληνικά', Japanese: '日本語', Chinese: '中文', Arabic: 'العربية', Russian: 'Русский',
}

export default async function LanguagePage() {
  const books = readList(await readAll(() => supabase
    .from('books')
    .select('id, title, language, cover_image_url, estimated_value_usd, publication_year')
    .order('id')), 'books')

  const byValue = (x, y) => (Number(y.estimated_value_usd) || 0) - (Number(x.estimated_value_usd) || 0)
    || (y.publication_year || 0) - (x.publication_year || 0)

  const byLang = new Map()
  for (const b of books ?? []) {
    if (!b.language) continue
    ;(byLang.get(b.language) ?? byLang.set(b.language, []).get(b.language)).push(b)
  }
  const languages = [...byLang.entries()]
    .map(([name, list]) => ({ name, books: list.sort(byValue) }))
    .sort((a, b) => b.books.length - a.books.length || a.name.localeCompare(b.name))
  const total = languages.reduce((n, l) => n + l.books.length, 0)

  // Band mosaic: the most valuable covers, taken round-robin so every language shows.
  const covers = []
  for (let i = 0; covers.length < 60 && i < 60; i++) {
    for (const l of languages) {
      const b = l.books.filter(b => b.cover_image_url)[i]
      if (b) covers.push(b.cover_image_url)
    }
  }

  return (
    <PageShell active="/language">
      <style>{`
        .shelves { padding: 1rem 0 3rem; }
        ${SHELF_CSS}
      `}</style>

      <PageBand
        eyebrow="Browse by"
        title={<>The <em>Languages</em></>}
        subtitle="The tongues the books on the shelves were printed in."
        meta={`${languages.length} languages · ${total} books`}
        images={covers}
      />

      <div className="shelves">
        {languages.map(l => (
          <CoverShelf key={l.name} name={l.name} href={`/language/${encodeURIComponent(l.name)}`}
            note={ENDONYM[l.name] && ENDONYM[l.name] !== l.name ? ENDONYM[l.name] : null} books={l.books} />
        ))}
      </div>
    </PageShell>
  )
}
