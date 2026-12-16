import { supabase } from '@/lib/supabase'
import { SITE as BASE } from '@/lib/seo.mjs'
import { readAll } from '@/lib/read-all.mjs'

// lastModified is a real date, never the time of the request:
// - a book: its updated_at
// - an author, chef or publisher (these tables have no updated_at): the
//   latest updated_at among their books, else the record's created_at
// - an index page: the latest updated_at in the catalog
// Authors and publishers with no books are left out; their pages are empty.

const latest = (a, b) => (!a ? b : !b ? a : a > b ? a : b)

export default async function sitemap() {
  let books = [], authors = [], chefs = [], publishers = [], bookAuthors = [], bookChefs = []
  try {
    // Paged: one request returns at most 1000 rows (lib/read-all.mjs).
    const res = await Promise.all([
      readAll(() => supabase.from('books').select('id, publisher_id, updated_at, created_at').order('id')),
      readAll(() => supabase.from('authors').select('id, created_at').order('id')),
      readAll(() => supabase.from('chefs').select('id, created_at').order('id')),
      readAll(() => supabase.from('publishers').select('id, created_at').order('id')),
      readAll(() => supabase.from('book_authors').select('book_id, author_id').order('book_id').order('author_id')),
      readAll(() => supabase.from('book_chefs').select('book_id, chef_id').order('id')),
    ])
    res.forEach((r, i) => { if (r.error) console.error('sitemap: query failed', i, r.error.message) })
    ;[books, authors, chefs, publishers, bookAuthors, bookChefs] = res.map(r => r.data || [])
  } catch (e) {
    console.error('sitemap: database read failed', e?.message)
    // Database unreachable: the static routes below still go out, without dates.
  }

  const bookDate = new Map(books.map(b => [b.id, b.updated_at || b.created_at || null]))
  const catalogDate = [...bookDate.values()].reduce(latest, null)

  const authorDate = new Map()
  for (const ba of bookAuthors) authorDate.set(ba.author_id, latest(authorDate.get(ba.author_id), bookDate.get(ba.book_id)))
  const chefDate = new Map()
  for (const bc of bookChefs) chefDate.set(bc.chef_id, latest(chefDate.get(bc.chef_id), bookDate.get(bc.book_id)))
  const publisherDate = new Map()
  for (const b of books) if (b.publisher_id) publisherDate.set(b.publisher_id, latest(publisherDate.get(b.publisher_id), bookDate.get(b.id)))

  const entry = (url, lastModified, changeFrequency, priority) =>
    lastModified ? { url, lastModified, changeFrequency, priority } : { url, changeFrequency, priority }

  const staticRoutes = [
    entry(BASE, catalogDate, 'daily', 1.0),
    entry(`${BASE}/collection`, catalogDate, 'daily', 0.9),
    entry(`${BASE}/antiquarian`, catalogDate, 'weekly', 0.8),
    entry(`${BASE}/authors`, catalogDate, 'weekly', 0.8),
    entry(`${BASE}/chefs`, catalogDate, 'weekly', 0.8),
    entry(`${BASE}/publishers`, catalogDate, 'weekly', 0.7),
    entry(`${BASE}/genre`, catalogDate, 'weekly', 0.7),
    entry(`${BASE}/language`, catalogDate, 'weekly', 0.7),
    entry(`${BASE}/collections`, catalogDate, 'weekly', 0.7),
    entry(`${BASE}/about`, null, 'monthly', 0.4),
  ]

  const dynamicRoutes = [
    ...books.map(b => entry(`${BASE}/books/${b.id}`, bookDate.get(b.id), 'weekly', 0.6)),
    ...authors.filter(a => authorDate.has(a.id))
      .map(a => entry(`${BASE}/authors/${a.id}`, authorDate.get(a.id) || a.created_at, 'monthly', 0.5)),
    ...chefs.map(c => entry(`${BASE}/chefs/${c.id}`, chefDate.get(c.id) || c.created_at, 'monthly', 0.5)),
    ...publishers.filter(p => publisherDate.has(p.id))
      .map(p => entry(`${BASE}/publishers/${p.id}`, publisherDate.get(p.id) || p.created_at, 'monthly', 0.4)),
  ]

  return [...staticRoutes, ...dynamicRoutes]
}
