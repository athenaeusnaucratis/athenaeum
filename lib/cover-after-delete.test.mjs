// Cases for lib/cover-after-delete.mjs: after a photo is deleted, what the
// book's cover pointer (books.cover_image_url) and the is_cover flag become.
// Rule: only a pointer that named the deleted photo is moved; a cropped cover
// uploaded through "Upload Cover" (38 of 292 books with photos on 2026-12-13)
// is never replaced by a photo.
// Run: node lib/cover-after-delete.test.mjs
import { coverAfterDelete } from './cover-after-delete.mjs'

let failed = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  if (show(got) !== show(want)) { failed++; console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`) }
}
function unsure(name, got) { console.log(`unsure  ${name} -> ${show(got)}`) }

const U = n => `https://res.cloudinary.com/x/image/upload/v1/athenaeum/b1/${n}.jpg`
const CROPPED = 'https://res.cloudinary.com/x/image/upload/v9/athenaeum/b1/cover.jpg'
const img = (id, sort_order, is_cover = false, image_url = U(id)) => ({ id, image_url, is_cover, sort_order })
const A = img('a', 0, true)

// ── must pass ──
eq('cover was the deleted photo: next photo takes over',
  coverAfterDelete({ coverUrl: U('a'), deleted: A, remaining: [img('b', 1), img('c', 2)] }),
  { coverUrl: U('b'), promoteId: 'b' })
eq('last photo deleted: pointer cleared',
  coverAfterDelete({ coverUrl: U('a'), deleted: A, remaining: [] }),
  { coverUrl: null, promoteId: null })
eq('cropped cover kept when the first photo goes (the bug)',
  coverAfterDelete({ coverUrl: CROPPED, deleted: A, remaining: [img('b', 1)] }),
  { coverUrl: CROPPED, promoteId: 'b' })
eq('cropped cover kept when the last photo goes',
  coverAfterDelete({ coverUrl: CROPPED, deleted: A, remaining: [] }),
  { coverUrl: CROPPED, promoteId: null })
eq('deleting a non-cover photo changes nothing',
  coverAfterDelete({ coverUrl: U('a'), deleted: img('b', 1), remaining: [A, img('c', 2)] }),
  { coverUrl: U('a'), promoteId: null })
eq('pointer named a photo without is_cover: still repaired',
  coverAfterDelete({ coverUrl: U('b'), deleted: img('b', 1), remaining: [A, img('c', 2)] }),
  { coverUrl: U('a'), promoteId: null })
eq('next photo is the lowest sort_order, whatever the list order',
  coverAfterDelete({ coverUrl: U('a'), deleted: A, remaining: [img('c', 2), img('b', 1)] }),
  { coverUrl: U('b'), promoteId: 'b' })
eq('a photo still marked is_cover wins over sort_order (two-cover book)',
  coverAfterDelete({ coverUrl: U('a'), deleted: A, remaining: [img('b', 1), img('c', 2, true)] }),
  { coverUrl: U('c'), promoteId: null })
eq('sort_order null goes last',
  coverAfterDelete({ coverUrl: U('a'), deleted: A, remaining: [img('x', null), img('b', 3)] }),
  { coverUrl: U('b'), promoteId: 'b' })
eq('equal sort_order: lower id first, so the answer is stable',
  coverAfterDelete({ coverUrl: U('a'), deleted: A, remaining: [img('q', 1), img('p', 1)] }),
  { coverUrl: U('p'), promoteId: 'p' })
eq('another row has the same URL: pointer stays on it',
  coverAfterDelete({ coverUrl: U('a'), deleted: A, remaining: [img('b', 1), img('dup', 2, false, U('a'))] }),
  { coverUrl: U('a'), promoteId: 'b' })

// ── must fail: these pointers do not name the deleted photo ──
eq('near miss: URL that only starts the same',
  coverAfterDelete({ coverUrl: U('a').replace('.jpg', ''), deleted: A, remaining: [img('b', 1)] }),
  { coverUrl: U('a').replace('.jpg', ''), promoteId: 'b' })
eq('near miss: same URL, different case',
  coverAfterDelete({ coverUrl: U('a').toUpperCase(), deleted: A, remaining: [img('b', 1)] }),
  { coverUrl: U('a').toUpperCase(), promoteId: 'b' })
eq('near miss: same file name in another book folder',
  coverAfterDelete({ coverUrl: U('a').replace('/b1/', '/b2/'), deleted: A, remaining: [img('b', 1)] }),
  { coverUrl: U('a').replace('/b1/', '/b2/'), promoteId: 'b' })
eq('near miss: null pointer and a photo with no URL do not match',
  coverAfterDelete({ coverUrl: null, deleted: img('a', 0, true, null), remaining: [img('b', 1)] }),
  { coverUrl: null, promoteId: 'b' })
eq('near miss: empty pointer and empty URL do not match',
  coverAfterDelete({ coverUrl: '', deleted: img('a', 0, true, ''), remaining: [img('b', 1)] }),
  { coverUrl: '', promoteId: 'b' })
eq('Open Library cover is left alone',
  coverAfterDelete({ coverUrl: 'https://covers.openlibrary.org/b/id/1-M.jpg', deleted: A, remaining: [] }),
  { coverUrl: 'https://covers.openlibrary.org/b/id/1-M.jpg', promoteId: null })
eq('no remaining list at all is treated as empty',
  coverAfterDelete({ coverUrl: U('a'), deleted: A, remaining: undefined }),
  { coverUrl: null, promoteId: null })

// ── unsure ──
unsure('no cover pointer, is_cover photo deleted (pointer stays null)',
  coverAfterDelete({ coverUrl: null, deleted: A, remaining: [img('b', 1)] }))
unsure('same photo with a Cloudinary size step in the URL (0 such rows today)',
  coverAfterDelete({ coverUrl: U('a').replace('/upload/', '/upload/w_400/'), deleted: A, remaining: [img('b', 1)] }))

console.log(failed ? `${failed} failed` : 'all passed')
if (failed) process.exitCode = 1
