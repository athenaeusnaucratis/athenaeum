// Which stored files belong to a book, so deleting the book or a photo can remove them.
// Only names inside the book's own folder are ever returned: Cloudinary
// "athenaeum/<id>/…" and Supabase `covers` "<id>/…" or "<id>.ext". A wrong
// pointer can therefore never reach another book's file.
// Cases: lib/book-files.test.mjs
import { publicId } from './cloudinary-id.mjs'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const SUPABASE_COVERS = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/covers\/(.+)$/

const ownCloudinary = (id, bookId) => id.startsWith(`athenaeum/${bookId}/`) && id.length > `athenaeum/${bookId}/`.length && !id.includes('..')
const ownSupabase = (path, bookId) => (path.startsWith(`${bookId}/`) || path.startsWith(`${bookId}.`)) && !path.includes('..') && path.length > bookId.length + 1

/** Where a book_images.storage_path lives: { kind: 'cloudinary', id } | { kind: 'supabase', path } | null. */
export function storagePathKind(storagePath, bookId) {
  if (typeof storagePath !== 'string' || !storagePath || !UUID.test(bookId ?? '')) return null
  if (storagePath.startsWith('athenaeum/')) return ownCloudinary(storagePath, bookId) ? { kind: 'cloudinary', id: storagePath } : null
  // Supabase paths are stored either as "supabase:<path>" or bare "<book id>/<file>".
  const path = storagePath.startsWith('supabase:') ? storagePath.slice('supabase:'.length) : storagePath
  return ownSupabase(path, bookId) ? { kind: 'supabase', path } : null
}

/** Files deleting the book should remove: { cloudinary: [public ids], supabase: [covers paths] }. */
export function bookFiles(bookId, { images = [], coverUrl = null } = {}) {
  if (!UUID.test(bookId ?? '')) return { cloudinary: [], supabase: [] }
  const cloudinary = new Set(), supabase = new Set()
  const add = k => { if (k?.kind === 'cloudinary') cloudinary.add(k.id); else if (k?.kind === 'supabase') supabase.add(k.path) }
  for (const img of images) add(storagePathKind(img?.storage_path, bookId))
  if (typeof coverUrl === 'string') {
    const id = publicId(coverUrl)
    if (id && /^https?:/.test(coverUrl)) add(storagePathKind(id, bookId))
    const m = coverUrl.split('?')[0].match(SUPABASE_COVERS)
    if (m) add(storagePathKind(decodeURIComponent(m[1]), bookId))
  }
  // The cover route saves a crop as "athenaeum/<id>/cover"; it may exist without any pointer.
  cloudinary.add(`athenaeum/${bookId}/cover`)
  return { cloudinary: [...cloudinary], supabase: [...supabase] }
}
