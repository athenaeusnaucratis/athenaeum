// What books.description_source becomes when a description is saved.
//   undefined  leave the column alone (description not sent, or not changed)
//   null       the description was cleared
//   'ai'       the saved text is the Claude draft, unchanged (line endings and
//              leading/trailing space aside)
//   'manual'   anything else the owner saved, an edited draft included
// Cases: lib/description-source.test.mjs

const norm = s => (typeof s === 'string' ? s.replace(/\r\n?/g, '\n').trim() : '') || null

export function nextDescriptionSource({ stored, saved, aiDraft }) {
  if (saved === undefined) return undefined
  const now = norm(saved)
  if (now === norm(stored)) return undefined
  if (now === null) return null
  const draft = norm(aiDraft)
  return draft !== null && now === draft ? 'ai' : 'manual'
}
