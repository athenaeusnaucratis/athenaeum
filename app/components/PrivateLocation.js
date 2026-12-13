'use client'

import Link from 'next/link'
import { usePrivateBook } from '@/lib/use-private-book'

// The book page's Location row. The location is private, so it is not in the
// page sent to visitors; the owner's browser loads it after the page arrives.
export default function PrivateLocation({ bookId }) {
  const fields = usePrivateBook(bookId)
  if (!fields?.location) return null
  return (
    <div className="meta-cell">
      <div className="meta-key">Location</div>
      <div className="meta-val">
        <Link href={`/location/${encodeURIComponent(fields.location)}`} className="author-name-link">{fields.location}</Link>
      </div>
    </div>
  )
}
