// Several authors in one text field, separated by ";" ("Alicia Rios; Lourdes March").
// A comma does not separate: catalogue form "Rios, Alicia" is one name.
// Used by the Add form, the copyright-page scan and POST /api/books.
// Cases: lib/scan-values.test.mjs
export const MAX_AUTHORS = 10

export function splitAuthors(text) {
  if (text === null || text === undefined) return []
  const seen = new Set()
  const out = []
  for (const part of String(text).split(';')) {
    const name = part.normalize('NFC').replace(/\s+/g, ' ').trim()
    const key = name.toLowerCase()
    if (!name || seen.has(key)) continue
    seen.add(key)
    out.push(name)
    if (out.length === MAX_AUTHORS) break
  }
  return out
}

export const joinAuthors = names => names.join('; ')
