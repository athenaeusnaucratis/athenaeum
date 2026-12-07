import { revalidatePath } from 'next/cache'

// Wrap a write route handler so a successful write clears the page cache.
// Pages are cached (export const revalidate); without this, an edit would not
// show until the cache expired. Invalidates the whole site: with ~500 books
// pages regenerate lazily on their next visit, so this is cheap.
export function withRevalidate(handler) {
  return async function revalidatingHandler(...args) {
    const res = await handler(...args)
    if (res && res.ok) {
      try {
        revalidatePath('/', 'layout')
      } catch (e) {
        console.error('revalidatePath failed:', e.message)
      }
    }
    return res
  }
}
