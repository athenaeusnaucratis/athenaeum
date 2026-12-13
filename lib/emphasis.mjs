// *Title* in a stored description or bio → italics on display.
// An opening * must start the text or follow a space or punctuation, and be
// followed by a non-space. A closing * must follow a non-space and be
// followed by the end, a space or punctuation (not a letter or digit). The
// pair must sit on one line, so a line that starts with an unclosed "*How
// to…" bullet is left as typed. Cases: lib/emphasis.test.mjs
const EMPHASIS = /(^|[\s(\[{"'“‘—–-])\*([^\s*](?:[^*\n]*[^\s*])?)\*(?=$|[\s.,;:!?)\]}"'”’—–-])/gu

export function splitEmphasis(text) {
  if (!text) return [{ text: '', em: false }]
  const out = []
  let last = 0
  for (const m of text.matchAll(EMPHASIS)) {
    const lead = m[1]
    const start = m.index + lead.length       // position of the opening *
    if (start > last) out.push({ text: text.slice(last, start), em: false })
    out.push({ text: m[2], em: true })
    last = m.index + m[0].length               // after the closing *
  }
  if (last < text.length) out.push({ text: text.slice(last), em: false })
  return out.length ? out : [{ text: '', em: false }]
}

// The same text with the emphasis stars removed (for meta descriptions).
export function stripEmphasis(text) {
  return splitEmphasis(text).map(s => s.text).join('')
}
