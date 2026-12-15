// Reading for cached pages. A failed read must not be rendered as an empty list or a 404:
// ISR keeps a rendered page for up to an hour. A thrown error is never cached; the last
// good page keeps being served, and a first visit gets app/error.js.
// Cases: lib/read-result.test.mjs (written first).

export class ReadError extends Error {}

// Errors that mean "no such row" for a single-row read: a malformed id, or .single() with no row.
const NONE = new Set(['22P02', 'PGRST116'])

function fail(what, error) {
  // The database's own text goes to the log, not the page (lib/api-error.mjs).
  console.error(`[read] ${what}:`, error?.code ?? '', error?.message ?? error)
  return new ReadError(`Could not read ${what}`)
}

export function readList(result, what) {
  if (!result) throw fail(what, 'no result')
  if (result.error) throw fail(what, result.error)
  return result.data ?? []
}

export function readOne(result, what) {
  if (!result) throw fail(what, 'no result')
  if (result.error) {
    if (NONE.has(result.error.code)) return null
    throw fail(what, result.error)
  }
  return result.data ?? null
}
