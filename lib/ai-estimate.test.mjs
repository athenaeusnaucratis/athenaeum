// Cases for lib/ai-estimate.mjs, written before it (2026-12-12). Run: node lib/ai-estimate.test.mjs
// aiEstimatedIds(rows): the ids of books whose most recent value_history row is an AI estimate.
import { aiEstimatedIds } from './ai-estimate.mjs'

let fails = 0
const eq = (name, got, want) => {
  const g = [...got].sort().join(','), w = [...want].sort().join(',')
  const ok = g === w; if (!ok) fails++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  got [${g}] want [${w}]`}`)
}
const r = (book_id, source, recorded_at) => ({ book_id, source, recorded_at })
const T1 = '2026-01-01T00:00:00+00:00', T2 = '2026-06-01T00:00:00+00:00', T3 = '2026-12-01T00:00:00+00:00'

// must pass
eq('single AI row', aiEstimatedIds([r('a', 'ai_estimate', T1)]), ['a'])
eq('AI after market', aiEstimatedIds([r('a', 'ebay_isbn', T1), r('a', 'ai_estimate', T2)]), ['a'])
eq('AI after market, rows out of order', aiEstimatedIds([r('a', 'ai_estimate', T3), r('a', 'abebooks', T1)]), ['a'])
eq('two books, one AI', aiEstimatedIds([r('a', 'ai_estimate', T1), r('b', 'abebooks', T1)]), ['a'])
eq('two AI books', aiEstimatedIds([r('a', 'ai_estimate', T1), r('b', 'ai_estimate', T2)]), ['a', 'b'])
eq('AI, market, AI again', aiEstimatedIds([r('a', 'ai_estimate', T1), r('a', 'ebay_isbn', T2), r('a', 'ai_estimate', T3)]), ['a'])
eq('timestamps with different offsets', aiEstimatedIds([r('a', 'abebooks', '2026-06-01T03:00:00+05:00'), r('a', 'ai_estimate', '2026-06-01T00:00:00+00:00')]), ['a'])
eq('timestamp with fractional seconds', aiEstimatedIds([r('a', 'abebooks', '2026-06-01T00:00:00+00:00'), r('a', 'ai_estimate', '2026-06-01T00:00:00.5+00:00')]), ['a'])

// must fail: books that must NOT be marked
eq('market after AI', aiEstimatedIds([r('a', 'ai_estimate', T1), r('a', 'ebay_isbn', T2)]), [])
eq('manual after AI', aiEstimatedIds([r('a', 'ai_estimate', T1), r('a', 'manual', T2)]), [])
eq('manual currency after AI', aiEstimatedIds([r('a', 'ai_estimate', T1), r('a', 'manual (₺300 TRY)', T2)]), [])
eq('same-year pooled after AI', aiEstimatedIds([r('a', 'ai_estimate', T1), r('a', 'abebooks_same_year+ebay_same_year', T2)]), [])
eq('near-miss source name', aiEstimatedIds([r('a', 'ai_estimated', T1)]), [])
eq('source containing ai_estimate', aiEstimatedIds([r('a', 'abebooks+ai_estimate', T1)]), [])
eq('source in capitals', aiEstimatedIds([r('a', 'AI_ESTIMATE', T1)]), [])
eq('no rows', aiEstimatedIds([]), [])
eq('null rows', aiEstimatedIds(null), [])
eq('row without book id', aiEstimatedIds([r(null, 'ai_estimate', T1)]), [])
eq('row without a date does not outrank a dated one', aiEstimatedIds([r('a', 'abebooks', T2), r('a', 'ai_estimate', null)]), [])
eq('later offset is earlier instant', aiEstimatedIds([r('a', 'ai_estimate', '2026-06-01T03:00:00+05:00'), r('a', 'abebooks', '2026-06-01T00:00:00+00:00')]), [])

// unsure, printed only: two rows at the same instant
console.log('unsure  AI and market at the same instant ->', [...aiEstimatedIds([r('a', 'abebooks', T1), r('a', 'ai_estimate', T1)])])

console.log(fails ? `\n${fails} failed` : '\nall passed')
process.exit(fails ? 1 : 0)
