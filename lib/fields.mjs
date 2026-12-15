// Reading numbers sent by the owner's editors. Cases: lib/fields.test.mjs
// parseInt alone turned "c. 1890" into a cleared field and "1,250" into 1. These either give
// a whole number or say the value is bad, so the route can answer 400 instead of storing it.
// Each returns { value } (undefined = field not sent, null = cleared) or { bad: true }.

// Extract a 4-digit year (1000-2199) from various date string formats; null if none.
// Used for catalogue and AI text, where a missing year is simply left blank.
export function parseYear(raw) {
  if (raw == null || raw === '') return null
  if (typeof raw === 'number') {
    return raw >= 1000 && raw <= 2200 ? Math.floor(raw) : null
  }
  const s = String(raw)
  const m = s.match(/\b(1[0-9]{3}|2[01][0-9]{2})\b/) // 1000-2199
  if (!m) return null
  return parseInt(m[1], 10)
}

const blank = v => v === null || (typeof v === 'string' && v.trim() === '')

export function intField(v) {
  if (v === undefined) return { value: undefined }
  if (blank(v)) return { value: null }
  if (typeof v === 'number') return Number.isInteger(v) && v >= 0 ? { value: v } : { bad: true }
  if (typeof v !== 'string') return { bad: true }
  const s = v.trim()
  if (/^\d+$/.test(s)) return { value: parseInt(s, 10) }
  if (/^\d{1,3}(,\d{3})+$/.test(s)) return { value: parseInt(s.replace(/,/g, ''), 10) }
  return { bad: true }
}

export function yearField(v) {
  if (v === undefined) return { value: undefined }
  if (blank(v)) return { value: null }
  if (typeof v !== 'number' && typeof v !== 'string') return { bad: true }
  if (typeof v === 'number' && !Number.isInteger(v)) return { bad: true }
  const y = parseYear(v)
  return y == null ? { bad: true } : { value: y }
}

// For a route: read the named number fields of a request body. Returns { values } holding only
// the fields that were sent, or { error } naming the first bad one.
export function readNumberFields(fields, spec) {
  const values = {}
  for (const [key, kind] of Object.entries(spec)) {
    const r = (kind === 'year' ? yearField : intField)(fields?.[key])
    if (r.bad) return { error: `${key.replace(/_/g, ' ')} must be ${kind === 'year' ? 'a year' : 'a whole number'}` }
    if (r.value !== undefined) values[key] = r.value
  }
  return { values }
}
