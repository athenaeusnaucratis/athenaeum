// Which Supabase projects scripts/copy-to-dev.mjs may write to: only those on
// this allow-list, and never the project it reads from. Production is not on
// the list, so no mistake in an env file can make the copy overwrite it.
// Cases: lib/copy-target.test.mjs
export const DEV_REFS = ['aucqdjmjaiakyljbsryu'] // athenaeum-dev

// "https://<ref>.supabase.co" → "<ref>", anything else → null.
function projectRef(url) {
  if (typeof url !== 'string' || !url.trim()) return null
  let u
  try { u = new URL(url.trim()) } catch { return null }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return null
  const m = u.hostname.match(/^([a-z0-9]{20})\.supabase\.co$/)
  return m ? m[1] : null
}

export function checkCopy({ fromUrl, toUrl }) {
  const from = projectRef(fromUrl)
  const to = projectRef(toUrl)
  if (!from) return { ok: false, reason: 'the source is not a Supabase project URL' }
  if (!to) return { ok: false, reason: 'the target is not a Supabase project URL' }
  if (from === to) return { ok: false, reason: 'the source and the target are the same project' }
  if (!DEV_REFS.includes(to)) return { ok: false, reason: `${to} is not a dev project (allowed: ${DEV_REFS.join(', ')})` }
  return { ok: true, from, to }
}
