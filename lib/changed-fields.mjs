// The form fields the owner changed since the editor opened, with their new
// values. Editors send only these: a field saved elsewhere on the same page
// (an AI description, a new cover, a refreshed bio) is then never written back
// with the value the page had when it loaded.
// Empty, null and undefined count as the same; a number equals its text;
// spaces at the ends and empty list rows do not count as changes.
// Cases: lib/changed-fields.test.mjs

function norm(v) {
  if (v === null || v === undefined) return ''
  if (Array.isArray(v)) return JSON.stringify(v.map(x => String(x ?? '').trim()).filter(Boolean))
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  return String(v).trim()
}

export function changedFields(before, after) {
  const out = {}
  const was = before || {}
  for (const [k, v] of Object.entries(after || {})) {
    if (norm(v) !== norm(was[k])) out[k] = v
  }
  return out
}
