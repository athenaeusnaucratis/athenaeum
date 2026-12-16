// Read every row of a query, in pages. The Supabase API returns at most
// 1000 rows per request (its max-rows setting), and .limit(5000) does not lift
// that: a longer read silently stops at the cap.
//
//   const { data, error } = await readAll(() =>
//     supabase.from('books').select('id, title').order('title').order('id'))
//
// build() must return a fresh query each time, ordered on a unique key (add
// .order('id') after any other order), or rows can repeat or go missing between pages.
// Each page starts where the rows received so far end, and the read stops at an
// empty page, so a server cap below pageSize cannot end it early; the price is
// one extra, empty request. Any error returns { data: null, error }, never a
// partial list. Cases: lib/read-all.test.mjs
export async function readAll(build, { pageSize = 1000, maxPages = 50 } = {}) {
  if (typeof build !== 'function') return { data: null, error: { message: 'readAll needs a query builder function', code: 'BAD_QUERY' } }
  const data = []
  for (let page = 0; page < maxPages; page++) {
    const from = data.length
    const { data: rows, error } = await build().range(from, from + pageSize - 1)
    if (error) return { data: null, error }
    if (!rows || rows.length === 0) return { data, error: null }
    data.push(...rows)
  }
  return { data: null, error: { message: `more than ${maxPages} pages of rows`, code: 'TOO_MANY_ROWS' } }
}
