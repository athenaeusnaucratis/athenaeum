// Ask Cloudinary for a resized copy of an image we host there.
// Inserts `w_<width>,q_auto,f_auto/` right after `/image/upload/`.
// Anything that is not a res.cloudinary.com image URL comes back unchanged.
// Cases: lib/cloudinary-url.test.mjs
export function cldThumb(url, width) {
  if (typeof url !== 'string' || !url) return url
  if (!Number.isInteger(width) || width <= 0) return url
  let u
  try { u = new URL(url) } catch { return url }
  if (u.hostname !== 'res.cloudinary.com') return url
  const m = u.pathname.match(/^\/[^/]+\/image\/upload\//)
  if (!m) return url
  u.pathname = m[0] + `w_${width},q_auto,f_auto/` + u.pathname.slice(m[0].length)
  return u.toString()
}
