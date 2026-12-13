// Cases for lib/description-source.mjs, written before it (2026-12-12).
// Run: node lib/description-source.test.mjs
//
// nextDescriptionSource({ stored, saved, aiDraft }) decides what books.description_source
// becomes when a description is saved:
//   undefined  leave the column alone (description not in the payload, or not changed)
//   null       the description was cleared
//   'ai'       the saved text is the Claude draft, unchanged
//   'manual'   anything else the owner saved
import { nextDescriptionSource as next } from './description-source.mjs'

let fails = 0
const eq = (name, got, want) => { const ok = got === want; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`) }
const DRAFT = 'A survey of Lyonnais bouchon cooking, with recipes from twelve kitchens.'
const OLD = 'Recipes from Lyon.'

// must pass
eq('description not in payload', next({ stored: OLD, saved: undefined, aiDraft: null }), undefined)
eq('saved unchanged', next({ stored: OLD, saved: OLD, aiDraft: null }), undefined)
eq('unchanged but for trailing space', next({ stored: OLD, saved: OLD + '  ', aiDraft: null }), undefined)
eq('unchanged but for CRLF', next({ stored: 'a\nb', saved: 'a\r\nb', aiDraft: null }), undefined)
eq('empty stays empty', next({ stored: null, saved: '', aiDraft: null }), undefined)
eq('unchanged although a draft was fetched', next({ stored: OLD, saved: OLD, aiDraft: DRAFT }), undefined)
eq('draft saved as is', next({ stored: OLD, saved: DRAFT, aiDraft: DRAFT }), 'ai')
eq('draft saved with trailing newline', next({ stored: OLD, saved: DRAFT + '\n', aiDraft: DRAFT }), 'ai')
eq('draft saved on a book with none', next({ stored: null, saved: DRAFT, aiDraft: DRAFT }), 'ai')
eq('typed, no draft', next({ stored: OLD, saved: 'My own words.', aiDraft: null }), 'manual')
eq('first description typed', next({ stored: null, saved: 'My own words.', aiDraft: null }), 'manual')
eq('cleared', next({ stored: OLD, saved: '', aiDraft: null }), null)
eq('cleared to whitespace', next({ stored: OLD, saved: '   \n', aiDraft: null }), null)
eq('cleared with null', next({ stored: OLD, saved: null, aiDraft: DRAFT }), null)

// must fail: near-misses that must NOT count as the AI draft
eq('draft with a sentence added', next({ stored: OLD, saved: DRAFT + ' I bought it in Lyon.', aiDraft: DRAFT }), 'manual')
eq('draft with its end cut', next({ stored: OLD, saved: DRAFT.slice(0, 40), aiDraft: DRAFT }), 'manual')
eq('draft with one word changed', next({ stored: OLD, saved: DRAFT.replace('twelve', 'ten'), aiDraft: DRAFT }), 'manual')
eq('draft differing only in case', next({ stored: OLD, saved: DRAFT.toLowerCase(), aiDraft: DRAFT }), 'manual')
eq('empty draft does not match typed text', next({ stored: OLD, saved: 'x', aiDraft: '' }), 'manual')
eq('draft that is not a string is ignored', next({ stored: OLD, saved: 'x', aiDraft: { text: 'x' } }), 'manual')
eq('draft equal to the old text: unchanged, not ai', next({ stored: DRAFT, saved: DRAFT, aiDraft: DRAFT }), undefined)

// unsure, printed only
console.log('unsure  draft with a double space collapsed ->', next({ stored: OLD, saved: 'A  b.', aiDraft: 'A b.' }))
console.log('unsure  draft with straight quotes made curly ->', next({ stored: OLD, saved: 'Cook’s book.', aiDraft: "Cook's book." }))

console.log(fails ? `\n${fails} failed` : '\nall passed')
process.exit(fails ? 1 : 0)
