// Fixture for judgeListing(listing, book). Written before the matcher.
// Listings 1-8 and several rejects are taken from real AbeBooks results (2026-12-08);
// the near-misses are constructed. Run: node lib/antiquarian-listing.test.mjs
import { judgeListing } from './antiquarian-listing.mjs'

const PASTEUR = {
  title: 'Études Sur le Vin',
  subtitle: 'Ses maladies, causes qui les provoquent, procédés nouveaux pour le conserver et pour le vieillir',
  year: 1873,
  author: 'Louis Pasteur',
}
const KING = {
  title: 'The Art of Cookery',
  subtitle: "In Imitation of Horace's Art of Poetry",
  year: 1709,
  author: 'William King',
}
const L = (title, author, publisher, description = '', priceUsd = 500) => ({ title, author, publisher, description, priceUsd })

const cases = [
  // ── must keep: the same book, same year, an original copy
  ['keep', 'King: title runs into subtitle', KING, L("Art of Cookery in Imitation of Horace's Art of Poetry", 'William King', 'Published by Printed for Bernard Lintott, London, 1709 Hardcover', "London: Printed for Bernard Lintott [1709?].First edition.", 650)],
  ['keep', 'King: comma then subtitle, bracketed author', KING, L("The Art of Cookery, in Imitation of Horace's Art of Poetry: with some letters to Dr. Lister", '[King, William]', 'Published by Printed for Bernard Lintott, London, 1709 First Edition', 'First edition. [6], 160 pp.', 2000)],
  ['keep', 'Pasteur: spaced colon, ex-library', PASTEUR, L('Etudes sur le vin : ses maladies , causes qui les provoquent , procede', 'Pasteur, Louis', 'Published by Librairie F. Savy, Paris, 1873 Hardcover', 'Ex-library, with few markings', 185)],
  ['keep', 'Pasteur: no punctuation, subtitle follows', PASTEUR, L('Etudes Sur Le Vin Ses Maladies Causes Qui Les Provoquent Procedes Nouveaux', 'Pasteur, Par M. L.', 'Published by Librairie F. Savy, Paris, 1873 Hardcover', 'Rebound for library in heavy green cloth.', 188.75)],
  ['keep', 'Pasteur: all caps with full stop', PASTEUR, L('ÉTUDES SUR LE VIN.', 'PASTEUR (Louis)', 'Published by Paris, Savy, 1873', '', 260.81)],
  ['keep', 'Pasteur: year only in description', PASTEUR, L('Études sur le vin, ses maladies.', 'Pasteur', '', 'Paris, F. Savy, 1873. In-8, demi-chagrin.', 423.54)],
  ['keep', 'King: bare title, no author field', KING, L('Art of Cookery', '', 'London, Lintott, 1709', '', 900)],
  ['keep', 'Pasteur: bare title, publisher is just the year', PASTEUR, L('Etudes sur le vin', 'Louis Pasteur', '1873', '', 501.56)],

  // ── must reject
  ['reject', 'near-miss title: words inserted', KING, L('Art of South American Cookery', 'Kathryn Ross', 'Published by Hippocrene, 1709', '', 4.99)],
  ['reject', 'near-miss title: "The Art of Fish Cookery"', KING, L('The Art of Fish Cookery', 'Milo Miloradovich', '1709', '', 1)],
  ['reject', 'near-miss title + modern reprint publisher', PASTEUR, L('Etudes Sur Le Vin Mousseux. (French Edition)', 'Pasteur', 'Published by Nabu Press, 2011', '', 17.54)],
  ['reject', 'near-miss title: same prefix, different work, same year', PASTEUR, L('Etudes sur le vin mousseux', 'Pasteur', 'Paris, 1873', '', 300)],
  ['reject', 'right title, modern year', KING, L('The Art of Cookery', 'William King', 'Published by Gale ECCO, Print Editions, 2010', '', 18)],
  ['reject', 'right title and year, facsimile reprint in description', KING, L("The Art of Cookery in Imitation of Horace's", 'William King', 'London, 1709', 'Facsimile reprint of the 1709 edition.', 25)],
  ['reject', 'reprint publisher that keeps the original year', PASTEUR, L('Études sur le vin', 'Pasteur', 'Published by Hachette Livre BnF, 1873', '', 21)],
  ['reject', 'right title, later year', PASTEUR, L('Études sur le vin', 'Pasteur', 'Paris, Savy, 1876', '', 400)],
  ['reject', 'right title and year, different author', PASTEUR, L('Etudes sur le vin', 'Duclaux, Émile', 'Paris 1873', '', 120)],
  ['reject', 'unrelated book', KING, L('Lost for Words', 'Edward St Aubyn', 'Published by Picador USA, 2015', '', 3.5)],
  ['reject', 'unrelated book naming the author', PASTEUR, L('LA VIE DE PASTEUR', 'Vallery-Radot', '1900', '', 13.38)],
  ['reject', 'no price', PASTEUR, L('Études sur le vin', 'Pasteur', 'Paris, 1873', '', null)],
  ['reject', 'facsimile flagged in the title', KING, L('The Art of Cookery [Facsimile]', 'William King', 'London, 1709', '', 30)],
  ['reject', 'book title only inside another title', PASTEUR, L('Pain, vin et veneison: Un livre de cuisine medievale (Etudes medievales)', '', '1873', '', 15.05)],

  // ── unsure: decisions a person might make differently; expected value is the rule's choice
  ['unsure:keep', 'facsimile half-title supplied in an original', KING, L('The Art of Cookery', 'King', 'London, 1709', 'First edition, with the half-title supplied in facsimile.', 700)],
  ['unsure:reject', 'no year anywhere in the listing', PASTEUR, L('Etudes sur le vin', 'Pasteur', '', '', 350)],
  ['unsure:keep', 'bound with other works (sammelband)', KING, L('The Art of Cookery; bound with two other works', 'King', 'London, 1709', '3 works in 1 vol.', 1500)],
  ['unsure:reject', 'author placed before the title', PASTEUR, L('Pasteur: Études sur le vin', 'Pasteur', 'Paris, 1873', '', 450)],
]

let bad = 0
for (const [expect, name, book, listing] of cases) {
  const { keep, reason } = judgeListing(listing, book)
  const want = expect.endsWith('keep')
  const ok = keep === want
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'FAIL'} [${expect}] ${name} -> ${keep ? 'keep' : 'reject'} (${reason})`)
}
console.log(`\n${cases.length - bad}/${cases.length} as expected`)
process.exit(bad ? 1 : 0)
