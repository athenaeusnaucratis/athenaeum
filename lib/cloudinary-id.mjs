// Cloudinary public id from a delivery URL (or a bare "athenaeum/..." storage path).
// Cases: lib/cloudinary-id.test.mjs
const CLOUD = 'mqhcplej'
// A transformation segment: comma-separated parts, each like w_400 / c_crop / t_thumb.
const TRANSFORM = /^[a-z]{1,3}_[^/,]*(,[a-z]{1,3}_[^/,]*)*$/

export function publicId(url) {
  if (typeof url !== 'string' || !url) return null
  if (!/^https?:\/\//i.test(url)) return url.startsWith('athenaeum/') ? url : null
  let u
  try { u = new URL(url) } catch { return null }
  if (u.hostname !== 'res.cloudinary.com') return null
  const parts = u.pathname.split('/').filter(Boolean)
  if (parts[0] !== CLOUD || parts[1] !== 'image' || parts[2] !== 'upload') return null
  let rest = parts.slice(3)
  // Leading transformation segments, then an optional version, end the delivery prefix.
  let i = 0
  while (i < rest.length - 1 && TRANSFORM.test(rest[i])) i++
  if (i < rest.length - 1 && /^v\d+$/.test(rest[i])) i++
  rest = rest.slice(i)
  if (!rest.length) return null
  const last = rest.length - 1
  rest[last] = rest[last].replace(/\.[a-z0-9]{2,5}$/i, '')
  return decodeURIComponent(rest.join('/'))
}
