// Fixture for lib/book-list-state.mjs. Run: node lib/book-list-state.test.mjs
import { pageWindow, readListState, writeListState } from './book-list-state.mjs'

let fails = 0
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) fails++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `\n     got  ${JSON.stringify(got)}\n     want ${JSON.stringify(want)}`}`)
}
const qs = s => new URLSearchParams(s)

// ── pageWindow(page, total): numbers and '…' gaps. First and last always shown.
// must pass
eq('1 page', pageWindow(1, 1), [1])
eq('7 pages, all shown', pageWindow(4, 7), [1, 2, 3, 4, 5, 6, 7])
eq('11 pages, at 1', pageWindow(1, 11), [1, 2, 3, '…', 11])
eq('11 pages, at 8 (the reported case)', pageWindow(8, 11), [1, '…', 6, 7, 8, 9, 10, 11])
eq('11 pages, at 11', pageWindow(11, 11), [1, '…', 9, 10, 11])
eq('11 pages, at 6', pageWindow(6, 11), [1, '…', 4, 5, 6, 7, 8, '…', 11])
eq('0 pages', pageWindow(1, 0), [])
// must fail (a naive window would produce these; the gap must not hide exactly one page)
eq('at 5 of 11: no "…" standing in for the single page 2', pageWindow(5, 11), [1, 2, 3, 4, 5, 6, 7, '…', 11])
eq('at 7 of 11: no "…" standing in for the single page 10', pageWindow(7, 11), [1, '…', 5, 6, 7, 8, 9, 10, 11])
// unsure: out-of-range page is clamped
eq('page beyond total clamps', pageWindow(40, 11), [1, '…', 9, 10, 11])

// ── readListState(params): only known values are accepted.
const D = { page: 1, q: '', sort: 'recent', dir: 'desc', lang: '', cond: '', fmt: '', view: 'grid' }
// must pass
eq('empty → defaults', readListState(qs('')), D)
eq('page 8', readListState(qs('page=8')).page, 8)
eq('all fields', readListState(qs('page=3&q=pasteur&sort=value&dir=asc&lang=French&cond=good&fmt=Hardcover&view=table')),
  { page: 3, q: 'pasteur', sort: 'value', dir: 'asc', lang: 'French', cond: 'good', fmt: 'Hardcover', view: 'table' })
eq('accented query survives', readListState(qs('q=L%E2%80%99%C3%89cole')).q, 'L’École')
// must fail (rejected, defaults used)
eq('page=0 → 1', readListState(qs('page=0')).page, 1)
eq('page=-3 → 1', readListState(qs('page=-3')).page, 1)
eq('page=abc → 1', readListState(qs('page=abc')).page, 1)
eq('page=2.5 → 1', readListState(qs('page=2.5')).page, 1)
eq('unknown sort → recent', readListState(qs('sort=price')).sort, 'recent')
eq('unknown dir → desc', readListState(qs('dir=up')).dir, 'desc')
eq('unknown view → grid', readListState(qs('view=list')).view, 'grid')
// unsure
eq('huge page kept here, clamped by the list', readListState(qs('page=999')).page, 999)

// ── writeListState(state): defaults are left out so the plain URL stays plain.
eq('defaults → empty', writeListState(D), '')
eq('page 8 only', writeListState({ ...D, page: 8 }), 'page=8')
eq('round trip', writeListState(readListState(qs('page=3&q=le vin&sort=year&dir=asc&view=table'))),
  'page=3&q=le+vin&sort=year&dir=asc&view=table')
eq('whitespace-only query left out', writeListState({ ...D, q: '   ' }), '')

console.log(fails ? `\n${fails} failed` : '\nall passed')
process.exit(fails ? 1 : 0)
