// Is a cover a photograph hosted on the site's own storage (our Cloudinary
// account, or the Supabase `covers` bucket), rather than a catalogue image from
// Open Library or Google Books? Used for the "Covers photographed" figure.
// Cases: lib/own-photo.test.mjs
import { publicId } from './cloudinary-id.mjs'

const SUPABASE_HOST = 'lnfjcyextzjjzvotfsle.supabase.co'

export function isOwnPhoto(url) {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return false
  if (publicId(url)) return true
  let u
  try { u = new URL(url) } catch { return false }
  return u.hostname === SUPABASE_HOST && u.pathname.startsWith('/storage/v1/object/public/covers/')
}
