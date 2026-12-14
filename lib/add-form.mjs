// The Add Book form (app/add/AddBookFlow.js): its fields, and how the fields
// chosen in a copyright-page scan review go into it. Cases: lib/add-form.test.mjs
import { SCAN_FIELDS } from './copyright-scan.mjs'

export const EMPTY_FORM = {
  title: '', subtitle: '', author: '', publisher: '',
  publication_year: '', page_count: '', language: '',
  cover_image_url: '', isbn_13: '', isbn_10: '',
  // Every field a copyright-page scan can fill (lib/copyright-scan.mjs).
  ...Object.fromEntries(SCAN_FIELDS.map(k => [k, ''])),
  credits: [],
}

// The value is blank as the scan review counts blanks: nothing, spaces, or "—".
const blank = v => v == null || (typeof v === 'string' && (v.trim() === '' || v.trim() === '—'))

// A new form with the chosen values in. A chosen value replaces what is there
// (the owner ticked it); a blank one changes nothing. Keys the form has no slot
// for are dropped. Text fields take only text or a number; credits only a list.
export function formWithScan(form, chosen) {
  const next = { ...form }
  for (const [k, v] of Object.entries(chosen || {})) {
    if (!(k in form)) continue
    if (k === 'credits') {
      if (Array.isArray(v)) next.credits = v
      continue
    }
    if (blank(v)) continue
    if (typeof v === 'string' || typeof v === 'number') next[k] = String(v)
  }
  return next
}
