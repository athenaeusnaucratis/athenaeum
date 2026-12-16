// Cases for lib/book-files.mjs, written before it (2026-12-12). Run: node lib/book-files.test.mjs
// storagePathKind(path, bookId) -> where a book_images.storage_path lives.
// bookFiles(bookId, { images, coverUrl }) -> the files deleting that book should remove.
import { storagePathKind, bookFiles } from './book-files.mjs'

let fails = 0
const eq = (name, got, want) => {
  const g = JSON.stringify(got), w = JSON.stringify(want), ok = g === w
  if (!ok) fails++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `\n     got  ${g}\n     want ${w}`}`)
}
const ID = '8abc0e0e-7933-4279-b8d5-2baff57724e4'
const OTHER = '6a4188ae-d437-4db4-92a9-ff66b0f2beaf'
const CLD = 'https://res.cloudinary.com/mqhcplej/image/upload/'
const SUPA = 'https://lnfjcyextzjjzvotfsle.supabase.co/storage/v1/object/public/covers/'

// storagePathKind — must pass
eq('cloudinary public id', storagePathKind(`athenaeum/${ID}/0_17796`, ID), { kind: 'cloudinary', id: `athenaeum/${ID}/0_17796` })
eq('supabase: prefix', storagePathKind(`supabase:${ID}/1_17796.jpg`, ID), { kind: 'supabase', path: `${ID}/1_17796.jpg` })
eq('bare supabase folder path (how Berries is stored)', storagePathKind(`${ID}/1_1779605609269.jpg`, ID), { kind: 'supabase', path: `${ID}/1_1779605609269.jpg` })
eq('bare supabase top-level file', storagePathKind(`${ID}.jpg`, ID), { kind: 'supabase', path: `${ID}.jpg` })
// storagePathKind — must fail (null): never another book's file, never a guess
eq('another book\'s cloudinary folder', storagePathKind(`athenaeum/${OTHER}/0_1`, ID), null)
eq('another book\'s supabase file', storagePathKind(`${OTHER}/0_1.jpg`, ID), null)
eq('cloudinary folder root only', storagePathKind(`athenaeum/${ID}/`, ID), null)
eq('id as a prefix of a longer name', storagePathKind(`${ID}x/0.jpg`, ID), null)
eq('path climbing out', storagePathKind(`${ID}/../${OTHER}.jpg`, ID), null)
eq('cloudinary climbing out', storagePathKind(`athenaeum/${ID}/../${OTHER}/0`, ID), null)
eq('empty', storagePathKind('', ID), null)
eq('null', storagePathKind(null, ID), null)
eq('a URL is not a storage path', storagePathKind(`${CLD}v1/athenaeum/${ID}/0_1.jpg`, ID), null)

// bookFiles — must pass
eq('photos, cover and cover crop', bookFiles(ID, {
  images: [{ storage_path: `athenaeum/${ID}/0_1` }, { storage_path: `athenaeum/${ID}/1_2` }],
  coverUrl: `${CLD}v9/athenaeum/${ID}/0_1.jpg`,
}), { cloudinary: [`athenaeum/${ID}/0_1`, `athenaeum/${ID}/1_2`, `athenaeum/${ID}/cover`], supabase: [] })
eq('supabase photos and supabase cover', bookFiles(ID, {
  images: [{ storage_path: `${ID}/1_1779605609269.jpg` }, { storage_path: `supabase:${ID}/2_1.jpg` }],
  coverUrl: `${SUPA}${ID}/1_1779605609269.jpg`,
}), { cloudinary: [`athenaeum/${ID}/cover`], supabase: [`${ID}/1_1779605609269.jpg`, `${ID}/2_1.jpg`] })
eq('top-level supabase cover from the cover route', bookFiles(ID, { images: [], coverUrl: `${SUPA}${ID}.png` }),
  { cloudinary: [`athenaeum/${ID}/cover`], supabase: [`${ID}.png`] })
eq('top-level supabase cover with a ?v= version (cover route since the cache fix)', bookFiles(ID, { images: [], coverUrl: `${SUPA}${ID}.png?v=1797400000000` }),
  { cloudinary: [`athenaeum/${ID}/cover`], supabase: [`${ID}.png`] })
eq('no photos, catalogue cover: only the possible crop', bookFiles(ID, { images: [], coverUrl: 'https://covers.openlibrary.org/b/id/1-M.jpg' }),
  { cloudinary: [`athenaeum/${ID}/cover`], supabase: [] })
eq('nothing passed', bookFiles(ID), { cloudinary: [`athenaeum/${ID}/cover`], supabase: [] })
// bookFiles — must fail: a file outside the book's own names is left alone
eq('cover pointing at another book\'s photo is not deleted', bookFiles(ID, { images: [], coverUrl: `${CLD}v1/athenaeum/${OTHER}/0_1.jpg` }),
  { cloudinary: [`athenaeum/${ID}/cover`], supabase: [] })
eq('another bucket is not touched', bookFiles(ID, { images: [], coverUrl: `https://lnfjcyextzjjzvotfsle.supabase.co/storage/v1/object/public/avatars/${ID}.jpg` }),
  { cloudinary: [`athenaeum/${ID}/cover`], supabase: [] })
eq('another book\'s image row is skipped', bookFiles(ID, { images: [{ storage_path: `athenaeum/${OTHER}/0_1` }] }),
  { cloudinary: [`athenaeum/${ID}/cover`], supabase: [] })
eq('not a book id: nothing at all', bookFiles('', { images: [{ storage_path: 'athenaeum//0' }] }), { cloudinary: [], supabase: [] })
eq('not a book id (a folder name): nothing', bookFiles('athenaeum', { images: [] }), { cloudinary: [], supabase: [] })
eq('duplicates listed once', bookFiles(ID, { images: [{ storage_path: `athenaeum/${ID}/0_1` }], coverUrl: `${CLD}v1/athenaeum/${ID}/0_1.jpg` }),
  { cloudinary: [`athenaeum/${ID}/0_1`, `athenaeum/${ID}/cover`], supabase: [] })

// unsure, printed only: a cover link with transformations still names the same file
console.log('unsure  transformed cover URL ->', JSON.stringify(bookFiles(ID, { coverUrl: `${CLD}c_crop,w_300/v1/athenaeum/${ID}/cover.jpg` })))

console.log(fails ? `\n${fails} failed` : '\nall passed')
process.exit(fails ? 1 : 0)
