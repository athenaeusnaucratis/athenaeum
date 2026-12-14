// What a price lookup needs to know about a book. The single and batch price routes
// both select PRICE_BOOK_COLUMNS and pass bookPriceInfo(book) to lookupBookPrice.
// Cases: lib/price-info.test.mjs

export const PRICE_BOOK_COLUMNS =
  'isbn_13, isbn_10, title, subtitle, language, country_of_origin, publication_year, format, condition, page_count, edition, printing_number, is_signed, authors:book_authors(authors(full_name)), publishers(name)'

export function bookPriceInfo(book) {
  const authors = (book.authors ?? []).map(a => a.authors?.full_name).filter(Boolean)
  return {
    isbn: book.isbn_13 || book.isbn_10,
    title: book.title,
    info: {
      language: book.language,
      country: book.country_of_origin,
      year: book.publication_year,
      format: book.format,
      condition: book.condition,
      pages: book.page_count,
      edition: book.edition,
      printing: book.printing_number,
      subtitle: book.subtitle,
      author: book.authors?.[0]?.authors?.full_name,
      authors,
      publisher: book.publishers?.name,
      signed: !!book.is_signed,
    },
  }
}
