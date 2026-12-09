// Stored nationality → the adjective chefs are grouped by ("France" → "French").
// Display-time only. Fixture: lib/nationality.test.mjs

const COUNTRY = {
  france: 'French', 'united states': 'American', usa: 'American', us: 'American', america: 'American',
  'great britain': 'British', 'united kingdom': 'British', uk: 'British', britain: 'British',
  england: 'English', switzerland: 'Swiss', brasil: 'Brazilian', brazil: 'Brazilian',
  turkiye: 'Turkish', 'türkiye': 'Turkish', turkey: 'Turkish', taiwan: 'Taiwanese',
  argentina: 'Argentine', spain: 'Spanish', italy: 'Italian', germany: 'German', austria: 'Austrian',
  belgium: 'Belgian', denmark: 'Danish', sweden: 'Swedish', norway: 'Norwegian', japan: 'Japanese',
  china: 'Chinese', mexico: 'Mexican', peru: 'Peruvian', australia: 'Australian', canada: 'Canadian',
  netherlands: 'Dutch', portugal: 'Portuguese', greece: 'Greek', india: 'Indian', lebanon: 'Lebanese',
}

const titleCase = s => s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, sep, c) => sep + c.toUpperCase())

export function nationality(stored) {
  const s = String(stored ?? '').trim().replace(/\s+/g, ' ')
  if (!/\p{L}/u.test(s)) return ''
  return COUNTRY[s.toLowerCase()] ?? titleCase(s)
}
