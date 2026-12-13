// After a book photo is deleted: where the book's cover pointer
// (books.cover_image_url) should point, and which photo, if any, becomes the
// is_cover photo. Only a pointer that named the deleted photo is moved, so a
// cropped cover uploaded through "Upload Cover" is never replaced by a photo.
// Cases: lib/cover-after-delete.test.mjs
function nextPhoto(remaining) {
  return remaining.slice().sort((a, b) =>
    (b.is_cover === true) - (a.is_cover === true) ||
    (a.sort_order ?? Infinity) - (b.sort_order ?? Infinity) ||
    String(a.id).localeCompare(String(b.id)),
  )[0] ?? null
}

export function coverAfterDelete({ coverUrl, deleted, remaining }) {
  const rest = remaining ?? []
  const next = nextPhoto(rest)
  const promoteId = deleted.is_cover && next && !next.is_cover ? next.id : null

  const pointedAtDeleted = Boolean(coverUrl) && coverUrl === deleted.image_url
  const stillShown = rest.some(i => i.image_url === coverUrl)
  return {
    coverUrl: pointedAtDeleted && !stillShown ? (next?.image_url ?? null) : coverUrl,
    promoteId,
  }
}
