// Read a route's JSON body. Cases: lib/body.test.mjs
// request.json() throws on a broken body; called with no catch, that gave an unformatted 500.
// Returns { body } for a JSON object, else { error } holding a 400 Response to return as is.
export async function readJson(request) {
  let body
  try {
    body = await request.json()
  } catch {
    return { error: Response.json({ error: 'The request body was not valid JSON' }, { status: 400 }) }
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return { error: Response.json({ error: 'The request body must be a JSON object' }, { status: 400 }) }
  }
  return { body }
}
