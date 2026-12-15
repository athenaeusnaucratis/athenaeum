// After a book photo's file is replaced (a re-crop): where the book's cover pointer
// (books.cover_image_url) should point. Only a pointer that named the old file moves,
// as in lib/cover-after-delete.mjs. Cases: lib/cover-after-replace.test.mjs
export function coverAfterReplace({ coverUrl, old, newUrl }) {
  const current = typeof coverUrl === 'string' ? coverUrl.trim() : coverUrl
  if (!newUrl || !old?.image_url) return coverUrl
  return current === old.image_url ? newUrl : coverUrl
}
