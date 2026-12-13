// Which books show an AI estimate: those whose most recent value_history row has
// source 'ai_estimate' exactly. Times are compared as instants, so offsets don't
// matter; a row without a time never outranks a dated one. When two rows share the
// latest instant and either is an AI estimate, the book is marked (over-label
// rather than pass an AI figure as a market one).
// Cases: lib/ai-estimate.test.mjs

export const AI_SOURCE = 'ai_estimate'

export function aiEstimatedIds(rows) {
  const latest = new Map() // book_id -> { t, ai }
  for (const row of rows || []) {
    if (!row?.book_id) continue
    const t = row.recorded_at ? Date.parse(row.recorded_at) : -Infinity
    const ai = row.source === AI_SOURCE
    const cur = latest.get(row.book_id)
    if (!cur || t > cur.t) latest.set(row.book_id, { t, ai })
    else if (t === cur.t && ai) cur.ai = true
  }
  return new Set([...latest].filter(([, v]) => v.ai).map(([id]) => id))
}
