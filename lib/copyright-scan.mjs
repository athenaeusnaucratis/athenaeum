// The prompt for reading a scanned copyright page (app/api/scan-copyright-page).
// Kept here so the same text can be run outside the route, on sample pages.

// The text fields a scan returns, in the order the review shows them (the order
// of the meta grid on the book page). The full credits list comes as well, as `credits`.
export const SCAN_FIELD_LABELS = [
  ['title', 'Title'],
  ['subtitle', 'Subtitle'],
  ['author', 'Author(s)'],
  ['isbn_13', 'ISBN-13'],
  ['isbn_10', 'ISBN-10'],
  ['publisher', 'Publisher'],
  ['country_of_origin', 'Country'],
  ['publication_year', 'Year'],
  ['edition', 'Edition'],
  ['printing_number', 'Printing'],
  ['page_count', 'Pages'],
  ['dimensions', 'Dimensions'],
  ['language', 'Language'],
  ['original_language', 'Original Language'],
  ['editor', 'Editor'],
  ['text_by', 'Text'],
  ['translators', 'Translators'],
  ['photographer', 'Photographer'],
  ['cover_photographer', 'Cover Photo'],
  ['food_stylist', 'Food Stylist'],
  ['designer', 'Designer'],
  ['cover_designer', 'Cover Design'],
  ['art_director', 'Art Director'],
  ['illustrator', 'Illustrator'],
]
export const SCAN_FIELDS = SCAN_FIELD_LABELS.map(([k]) => k)

export const COPYRIGHT_SCHEMA = `{
  "title": null,
  "subtitle": null,
  "authors": [],
  "isbn_13": null,
  "isbn_10": null,
  "publisher": null,
  "country_of_origin": null,
  "publication_year": null,
  "edition": null,
  "printing_number": null,
  "page_count": null,
  "dimensions": null,
  "language": null,
  "original_language": null,
  "editor": null,
  "text_by": null,
  "translators": [],
  "photographer": null,
  "cover_photographer": null,
  "food_stylist": null,
  "designer": null,
  "cover_designer": null,
  "art_director": null,
  "illustrator": null,
  "credits": []
}`

export function copyrightPrompt(ocrText) {
  return `You are extracting bibliographic metadata from a scanned copyright page of a cookbook.

${ocrText ? `OCR TEXT FROM THE PAGE:\n${ocrText}\n\n` : 'No OCR text is available; read the image directly.\n\n'}Copyright pages typically contain: ISBN(s), publisher name and address, publication year, edition/printing statements, copyright holder, and credits for editor, designer, photographer, translator, food stylist, art director, illustrator.

Rules — READ CAREFULLY:
- Extract ONLY what is written on the page. Do NOT guess, invent, or fill in from your general knowledge.
- If a field is not present on the page, leave it null (or empty string).
- ISBN: strip hyphens and non-digits. 13-digit → isbn_13; 10-digit → isbn_10. If multiple are listed (hardcover, paperback, e-book), take the primary printed edition's ISBN.
- Copy only the ISBNs printed on the page, digit for digit. NEVER convert an ISBN-10 into an ISBN-13 or the other way round: when only an ISBN-10 is printed, isbn_13 is null.
- authors: the book's authors, each written "First Last" (cataloguing data "Rios, Alicia" → "Alicia Rios"), in the order the page gives them. Take them from the statement after the title in the cataloguing data ("The heritage of Spanish cooking / Alicia Rios and Lourdes March" → ["Alicia Rios", "Lourdes March"]), the main heading of the cataloguing data, or an "Author", "Text by" or "Recipes" credit. Include co-authors listed as added entries in the cataloguing data, but NOT the photographer, editor, designer, translator or illustrator even when they are listed there too. Example: main heading "Smith, Jane." with added entries "I. Brown, Tom. II. Green, Ann." where Ann Green is credited as Photographer → ["Jane Smith", "Tom Brown"]. A person named in the copyright line counts only when the page also calls them the author. Empty list if the page names no author.
- page_count: the page count printed in the cataloguing data ("256 p." → 256; "xii, 256 p." → 256). Null if not printed.
- dimensions: the size printed in the cataloguing data, as printed ("33.5 x 24.5 cm", "28 cm"). Null if not printed.
- publication_year: the copyright year (©2019 → 2019). If a copyright range like "© 2015, 2019", use the latest. 4-digit integer.
- edition: "First Edition", "Revised Edition", "10th Anniversary Edition", "Second Edition", etc. Only if explicitly stated.
- printing_number: the printing statement ("2nd printing" → "2nd"; "First edition, third printing" → "3rd"; a bare row of numbers "10 9 8 7 6 5" means the printing is the lowest number shown, so "5"). Keep as short text.
- publisher: the imprint / publishing house name only (e.g. "Ten Speed Press"). Do not include city or LLC/Ltd suffix if separable.
- country_of_origin: the country where the book was **published** — NOT where it was physically printed. This is the country of the publishing house, not the manufacturing location. Priority order for extraction:
  1. **Publisher's address / place of establishment**. If the publisher line reads "Ten Speed Press, Berkeley, California" → "United States"; "Éditions Robert Laffont, Paris" → "France"; "Phaidon Press Limited, London" → "United Kingdom"; "Yapı Kredi Yayınları, İstanbul" → "Turkey"; "Shibata Publishing, Tokyo" → "Japan".
  2. **The copyright holder's country**, if the copyright line names one explicitly ("Copyright © 2019 by Ten Speed Press, an imprint of the Crown Publishing Group, a division of Penguin Random House LLC, New York" → "United States").
  3. **"Country of publication"** in CIP data (e.g. Library of Congress CIP often names the publication country).
- **IGNORE "Printed in X" lines when X is a manufacturing hub that does not match the publisher's country.** Books published in the US, UK, France, Germany, etc. are commonly *printed* in China, South Korea, Malaysia, Singapore, or Vietnam for cost reasons — this is the manufacturing location, not the country of publication. Only fall back to "Printed in X" if there is genuinely no other country signal on the page AND X is plausibly the publisher's own country (e.g. "Printed in France" for a French publisher, "Printed in the United States" for an American publisher).
- Return the full country name in English ("United States", "United Kingdom", "France", "Turkey", "Germany", "Italy", "Japan"). Leave null if the page shows no country signal you can attribute to the publisher.
- language: full English name of the book's primary language.
- original_language: if this is a translation, the language of the original. Otherwise null.
- translators: a list with one entry per translator, each the full name as printed (["Philip Hyman", "Mary Hyman"]). Empty list if none is credited.
- Contributor role fields (editor, text_by, photographer, cover_photographer, food_stylist, designer, cover_designer, art_director, illustrator): full name if explicitly credited on the page. Common credit phrasings — "Edited by", "Text by", "Photographs by", "Cover photograph by", "Food styling by", "Designed by", "Cover design by", "Art direction by", "Illustrations by". Otherwise null.
- Do NOT confuse the food_stylist with the photographer, or the cover_designer with the interior designer. Match the credit as printed.
- credits: EVERY credit line on the page, in page order, as a list of {"group": ..., "role": ..., "name": ...}. Include every heading, whether or not it fits a field above (e.g. "Typographer", "Chef", "Test Cooks", "Copyeditor", "Indexer", "Print Coordinator", "Props Provided By"), and companies as well as people.
  - role: the heading exactly as printed, in normal capitalisation, without a trailing colon ("Book & Photo Designer", "Editorial Director, Books").
  - name: the name or names after it, as printed but in normal capitalisation, comma-separated when there are several.
  - group: only when the line sits indented under a block heading such as "Photoshoot Kitchen Team"; that heading, in normal capitalisation. Otherwise leave group out.
  - Not credits: the copyright holder, "Pictured on…" lines, ISBN and cataloguing data, prices, the publisher's or distributor's address.

Return ONLY the JSON object matching this exact schema:
${COPYRIGHT_SCHEMA}`
}
