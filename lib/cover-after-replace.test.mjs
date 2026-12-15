// Cases for coverAfterReplace (lib/cover-after-replace.mjs), written before it (audit 2026-12-15 code W6).
// A re-cropped photo replaces the old one in place (same row, sort order and cover flag).
// The book's cover pointer moves to the new file only if it named the old one, the same rule
// as after a delete (lib/cover-after-delete.mjs): a cover from "Upload Cover" is never replaced.
// Run: node lib/cover-after-replace.test.mjs
import { coverAfterReplace } from './cover-after-replace.mjs'

const OLD = 'https://res.cloudinary.com/x/image/upload/v1/athenaeum/b/0_111.jpg'
const NEW = 'https://res.cloudinary.com/x/image/upload/v2/athenaeum/b/0_222.jpg'
const CROPPED = 'https://res.cloudinary.com/x/image/upload/v1/athenaeum/covers/b.jpg'

let bad = 0, n = 0
const eq = (group, name, got, want) => {
  n++
  const ok = got === want
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'FAIL'} [${group}] ${name} -> ${JSON.stringify(got)}${ok ? '' : ` (want ${JSON.stringify(want)})`}`)
}

// ── must pass: the pointer named the old photo, so it follows the new file
eq('pass', 'cover photo re-cropped', coverAfterReplace({ coverUrl: OLD, old: { image_url: OLD, is_cover: true }, newUrl: NEW }), NEW)
eq('pass', 'pointer named a non-cover photo (older data)', coverAfterReplace({ coverUrl: OLD, old: { image_url: OLD, is_cover: false }, newUrl: NEW }), NEW)
eq('pass', 'pointer with spaces around it', coverAfterReplace({ coverUrl: ` ${OLD} `, old: { image_url: OLD, is_cover: true }, newUrl: NEW }), NEW)

// ── must fail: the pointer does not move
eq('fail', 'pointer names an "Upload Cover" crop', coverAfterReplace({ coverUrl: CROPPED, old: { image_url: OLD, is_cover: true }, newUrl: NEW }), CROPPED)
eq('fail', 'pointer names another photo', coverAfterReplace({ coverUrl: 'https://e/other.jpg', old: { image_url: OLD, is_cover: false }, newUrl: NEW }), 'https://e/other.jpg')
eq('fail', 'near-miss: same file, other size transform', coverAfterReplace({ coverUrl: OLD.replace('upload/', 'upload/w_400/'), old: { image_url: OLD, is_cover: true }, newUrl: NEW }), OLD.replace('upload/', 'upload/w_400/'))
eq('fail', 'near-miss: old URL is a prefix of the pointer', coverAfterReplace({ coverUrl: OLD + '?x=1', old: { image_url: OLD, is_cover: true }, newUrl: NEW }), OLD + '?x=1')
eq('fail', 'no new URL: pointer unchanged', coverAfterReplace({ coverUrl: OLD, old: { image_url: OLD, is_cover: true }, newUrl: '' }), OLD)
eq('fail', 'old photo has no URL: pointer unchanged', coverAfterReplace({ coverUrl: null, old: { image_url: null, is_cover: true }, newUrl: NEW }), null)

// ── unsure: no pointer at all, and the replaced photo is the cover photo.
// Chosen: left blank, as after a delete (only a pointer that named the photo moves).
eq('unsure', 'no pointer, cover photo re-cropped', coverAfterReplace({ coverUrl: null, old: { image_url: OLD, is_cover: true }, newUrl: NEW }), null)

console.log(`\n${n - bad}/${n} passed`)
process.exit(bad ? 1 : 0)
