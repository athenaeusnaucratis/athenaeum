// Read a fetch() reply as JSON without throwing. Returns the parsed object or
// array; anything else (an HTML error page, an empty or cut-off body, a bare
// string or number) becomes { error } with a short message, so the caller's
// usual `json.error` path shows it and its busy flag still clears.
// Cases: lib/read-json.test.mjs
export async function readJson(res) {
  let text = ''
  try {
    text = await res.text()
  } catch {
    // The body stream broke; fall through to the "could not read" message.
  }
  try {
    const value = JSON.parse(text)
    if (value !== null && typeof value === 'object') return value
  } catch {
    // Not JSON; fall through.
  }
  return res.ok
    ? { error: 'The server sent a reply this page could not read.' }
    : { error: `The server could not finish the request (HTTP ${res.status}).` }
}

// fetch() and readJson() together, for a page that must always get an answer:
// { ok, status, json, res }. A network failure gives ok: false, status: 0 and
// a short { error } instead of throwing, so "Saving…" style flags always clear.
export async function fetchJson(url, options) {
  let res
  try {
    res = await fetch(url, options)
  } catch {
    return { ok: false, status: 0, res: null, json: { error: 'Could not reach the server. Check the connection and try again.' } }
  }
  return { ok: res.ok, status: res.status, res, json: await readJson(res) }
}
