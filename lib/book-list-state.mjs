// The collection list's state (page, search, sort, filters, view) kept in the URL, so coming
// back from a book returns to the same page. Fixture: lib/book-list-state.test.mjs

const SORTS = ['recent', 'title', 'author', 'year', 'value']
const DIRS = ['asc', 'desc']
const VIEWS = ['grid', 'table']
export const LIST_DEFAULTS = { page: 1, q: '', sort: 'recent', dir: 'desc', lang: '', cond: '', fmt: '', view: 'grid' }

/** @param {URLSearchParams} params */
export function readListState(params) {
  const get = k => params.get(k) ?? ''
  const pick = (k, allowed) => (allowed.includes(get(k)) ? get(k) : LIST_DEFAULTS[k])
  const page = /^[1-9]\d*$/.test(get('page')) ? Number(get('page')) : 1
  return {
    page,
    q: get('q'),
    sort: pick('sort', SORTS),
    dir: pick('dir', DIRS),
    lang: get('lang'),
    cond: get('cond'),
    fmt: get('fmt'),
    view: pick('view', VIEWS),
  }
}

/** Query string without the leading '?'; values equal to the defaults are left out. */
export function writeListState(state) {
  const p = new URLSearchParams()
  for (const k of ['page', 'q', 'sort', 'dir', 'lang', 'cond', 'fmt', 'view']) {
    const v = k === 'q' ? String(state.q ?? '').trim() : state[k]
    if (v !== '' && v != null && v !== LIST_DEFAULTS[k]) p.set(k, String(v))
  }
  return p.toString()
}

/** Page buttons: first, last, and two either side of the current page, '…' for longer gaps. */
export function pageWindow(page, total) {
  if (total < 1) return []
  const cur = Math.min(Math.max(page, 1), total)
  const shown = new Set([1, total])
  for (let i = cur - 2; i <= cur + 2; i++) if (i >= 1 && i <= total) shown.add(i)
  const nums = [...shown].sort((a, b) => a - b)
  const out = []
  nums.forEach((n, i) => {
    const prev = nums[i - 1]
    if (prev && n - prev === 2) out.push(prev + 1) // a gap of one page shows that page
    else if (prev && n - prev > 2) out.push('…')
    out.push(n)
  })
  return out
}
