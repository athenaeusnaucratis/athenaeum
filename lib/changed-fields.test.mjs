// Cases for lib/changed-fields.mjs: which form fields the owner changed since
// the editor opened. Editors send only these, so a field saved elsewhere on the
// page (an AI description, a new cover, a refreshed bio) is not written back
// with the value the page had when it loaded.
// Run: node lib/changed-fields.test.mjs
import { changedFields } from './changed-fields.mjs'

let failed = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  if (show(got) !== show(want)) { failed++; console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`) }
}
function unsure(name, got) { console.log(`unsure  ${name} -> ${show(got)}`) }

// ── must pass: a change the owner made is sent, with the new value ──
eq('the reported bug: only the edited field goes, not the stale description',
  changedFields({ title: 'Old', description: 'page-load text' }, { title: 'New', description: 'page-load text' }), { title: 'New' })
eq('description edited in the form', changedFields({ description: 'a' }, { description: 'b' }), { description: 'b' })
eq('a field cleared', changedFields({ edition: 'First' }, { edition: '' }), { edition: '' })
eq('a field filled', changedFields({ edition: '' }, { edition: 'First' }), { edition: 'First' })
eq('a number changed', changedFields({ publication_year: 1995 }, { publication_year: '1996' }), { publication_year: '1996' })
eq('a box ticked', changedFields({ is_signed: false }, { is_signed: true }), { is_signed: true })
eq('a box unticked', changedFields({ is_signed: true }, { is_signed: false }), { is_signed: false })
eq('authors reordered', changedFields({ authors: ['A', 'B'] }, { authors: ['B', 'A'] }), { authors: ['B', 'A'] })
eq('an author added', changedFields({ authors: ['A'] }, { authors: ['A', 'B'] }), { authors: ['A', 'B'] })
eq('an author removed', changedFields({ authors: ['A', 'B'] }, { authors: ['A', ''] }), { authors: ['A', ''] })
eq('case is a change', changedFields({ title: 'Foo' }, { title: 'foo' }), { title: 'foo' })
eq('zero is a value', changedFields({ page_count: '' }, { page_count: 0 }), { page_count: 0 })
eq('a key only the form has, with a value', changedFields({}, { location: 'SF' }), { location: 'SF' })

// ── must fail: nothing the owner did not change ──
eq('nothing changed', changedFields({ title: 'A', authors: ['X'], is_signed: false }, { title: 'A', authors: ['X'], is_signed: false }), {})
eq('null and empty are the same', changedFields({ subtitle: null }, { subtitle: '' }), {})
eq('undefined and empty are the same', changedFields({ subtitle: undefined }, { subtitle: '' }), {})
eq('a number and its text are the same', changedFields({ publication_year: 1995 }, { publication_year: '1995' }), {})
eq('spaces at the ends are not a change', changedFields({ title: 'Foo' }, { title: ' Foo ' }), {})
eq('an empty author row is not a change', changedFields({ authors: ['A'] }, { authors: ['A', ''] }), {})
eq('spaces around an author are not a change', changedFields({ authors: ['A'] }, { authors: [' A '] }), {})
eq('a key only the snapshot has is not sent', changedFields({ notes: 'x' }, {}), {})
eq('a key only the form has, left empty, is not sent', changedFields({}, { location: '' }), {})
eq('near miss: same description, different cover elsewhere', changedFields({ cover_image_url: 'https://a/1.jpg', description: 'd' }, { cover_image_url: 'https://a/1.jpg', description: 'd' }), {})
eq('no snapshot at all: nothing is assumed changed', changedFields(null, null), {})

// ── unsure ──
unsure('inner spaces doubled', changedFields({ title: 'a b' }, { title: 'a  b' }))
unsure('false against empty', changedFields({ is_signed: '' }, { is_signed: false }))

if (failed) { console.log(`${failed} failed`); process.exit(1) }
console.log('all passed')
