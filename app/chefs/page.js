import { supabase } from '@/lib/supabase'
import { readList } from '@/lib/read-result.mjs'
import PageShell from '@/app/components/PageShell'
import PageBand from '@/app/components/PageBand'
import ChefGallery from '@/app/components/ChefGallery'
import OwnerOnly from '@/app/components/OwnerOnly'
import Link from 'next/link'
import { filingName } from '@/lib/author-sort.mjs'
import { nationality } from '@/lib/nationality.mjs'
import { canonical } from '@/lib/seo.mjs'
import { readAll } from '@/lib/read-all.mjs'

export const metadata = {
  title: "The Chefs",
  description: "The cooks behind the books, and the kitchens they ran.",
  alternates: { canonical: canonical("/chefs") },
}

export const revalidate = 3600

export default async function ChefsPage() {
  const chefs = readList(await readAll(() => supabase
    .from('chefs')
    .select('id, full_name, sort_name, nationality, photo_url, restaurants, birth_year, death_year, book_chefs(books(cover_image_url, estimated_value_usd))')
    .order('id')), 'chefs')

  const entries = (chefs ?? [])
    .map(c => {
      const books = (c.book_chefs ?? []).map(bc => bc.books).filter(Boolean)
      return {
        id: c.id,
        name: c.full_name || c.sort_name,
        filed: filingName(c.full_name, c.sort_name),
        nationality: nationality(c.nationality),
        photo: c.photo_url || null,
        restaurants: c.restaurants || '',
        birth: c.birth_year || null,
        death: c.death_year || null,
        bookCount: books.length,
        books,
      }
    })
    .sort((x, y) => x.filed.localeCompare(y.filed, 'en', { sensitivity: 'base' }))

  const covers = entries.flatMap(c => c.books)
    .filter(b => b.cover_image_url)
    .sort((a, b) => (Number(b.estimated_value_usd) || 0) - (Number(a.estimated_value_usd) || 0))
    .map(b => b.cover_image_url)

  const countries = new Set(entries.map(c => c.nationality).filter(Boolean))

  return (
    <PageShell active="/chefs">
      <PageBand
        eyebrow="Reference"
        title={<>The <em>Chefs</em></>}
        subtitle="The cooks behind the books, and the kitchens they ran."
        meta={`${entries.length} chefs · ${countries.size} nationalities`}
        images={covers}
      />
      <ChefGallery
        chefs={entries.map(({ books, ...c }) => c)}
        action={<OwnerOnly><Link href="/chefs/new" className="cg-add">+ Add chef</Link></OwnerOnly>}
      />
    </PageShell>
  )
}
