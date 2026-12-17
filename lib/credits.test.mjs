// Cases for lib/credits.mjs: the full credits list kept as printed, and which
// credit heading fills which of the book's role fields.
// Most headings are from two real copyright pages: Comfort Food Makeovers
// (America's Test Kitchen, 2013) and Today's Gourmet (KQED, 1991).
// Run: node lib/credits.test.mjs
import { roleOf, rolesFromCredits, cleanCredits } from './credits.mjs'

let failed = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  if (show(got) !== show(want)) { failed++; console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`) }
}
function unsure(name, got) { console.log(`unsure  ${name} -> ${show(got)}`) }

// ── roleOf: must pass ──
eq('Managing Editor', roleOf('Managing Editor'), 'editor')
eq('Executive Editor', roleOf('EXECUTIVE EDITOR:'), 'editor')
eq('Edited by', roleOf('Edited by'), 'editor')
eq('Editor', roleOf('Editor'), 'editor')
eq('Book & Photo Designer', roleOf('Book & Photo Designer'), 'designer')
eq('Designer', roleOf('DESIGNER:'), 'designer')
eq('Book design', roleOf('Book design by'), 'designer')
eq('Photographer', roleOf('Photographer'), 'photographer')
eq('Staff Photographer', roleOf('STAFF PHOTOGRAPHER:'), 'photographer')
eq('Photographs by', roleOf('Photographs by'), 'photographer')
eq('Photography', roleOf('Photography'), 'photographer')
eq('Front Cover Photograph', roleOf('FRONT COVER PHOTOGRAPH:'), 'cover_photographer')
eq('Cover photography', roleOf('Cover photography'), 'cover_photographer')
eq('Food Stylist', roleOf('Food Stylist'), 'food_stylist')
eq('Food Styling', roleOf('FOOD STYLING:'), 'food_stylist')
eq('Art Director', roleOf('ART DIRECTOR:'), 'art_director')
eq('Art direction', roleOf('Art direction by'), 'art_director')
eq('Cover design', roleOf('Cover design by'), 'cover_designer')
eq('Jacket designer', roleOf('Jacket Designer'), 'cover_designer')
eq('Illustrations by', roleOf('Illustrations by'), 'illustrator')
eq('Text by', roleOf('Text by'), 'text_by')
eq('Text', roleOf('Text'), 'text_by')
eq('Translated by', roleOf('Translated from the French by'), 'translators')

// ── roleOf: must fail (kept in the list, fills no field) ──
eq('near miss: Typographer is not Text', roleOf('Typographer'), null)
eq('near miss: Typography is not Text', roleOf('Typography'), null)
eq('near miss: Editorial Director is not Editor', roleOf('EDITORIAL DIRECTOR:'), null)
eq('near miss: Editorial Director, Books', roleOf('EDITORIAL DIRECTOR, BOOKS:'), null)
eq('near miss: Executive Food Editor', roleOf('EXECUTIVE FOOD EDITOR:'), null)
eq('near miss: Associate Editors', roleOf('ASSOCIATE EDITORS:'), null)
eq('near miss: Assistant Editor', roleOf('ASSISTANT EDITOR:'), null)
eq('near miss: Copyeditor', roleOf('COPYEDITOR:'), null)
eq('near miss: Additional Photography is not the photographer', roleOf('ADDITIONAL PHOTOGRAPHY:'), null)
eq('near miss: Back Cover Portrait is not the cover photographer', roleOf('Back Cover Portrait'), null)
eq('near miss: Print Coordinator', roleOf('Print Coordinator'), null)
eq('near miss: Props Provided By is not food styling', roleOf('Props Provided By:'), null)
eq('near miss: Prop stylist', roleOf('Prop Stylist'), null)
eq('Chef', roleOf('Chef'), null)
eq('Test Cooks', roleOf('TEST COOKS:'), null)
eq('Production Director', roleOf('PRODUCTION DIRECTOR:'), null)
eq('Senior Project Manager', roleOf('SENIOR PROJECT MANAGER:'), null)
eq('Proofreader', roleOf('PROOFREADER:'), null)
eq('Indexer', roleOf('INDEXER:'), null)
eq('Workflow and Digital Asset Manager', roleOf('WORKFLOW AND DIGITAL ASSET MANAGER:'), null)
eq('near miss: Contributing Editors', roleOf('Contributing Editors'), null)
eq('near miss: Design Coordinator is not the designer', roleOf('Design Coordinator'), null)
eq('empty heading', roleOf(''), null)

// ── unsure ──
unsure('Creative Director', roleOf('Creative Director'))
unsure('Editor-in-Chief', roleOf('Editor-in-Chief'))
unsure('Recipes and text', roleOf('Recipes and text'))

// ── rolesFromCredits: the two pages, as the scan should list them ──
const comfort = [
  { role: 'Editorial Director', name: 'Jack Bishop' },
  { role: 'Editorial Director, Books', name: 'Elizabeth Carduff' },
  { role: 'Executive Editor', name: 'Lori Galvin' },
  { role: 'Executive Food Editor', name: 'Julia Collin Davison' },
  { role: 'Associate Editors', name: 'Kate Hartke, Christie Morrison, Dan Zuccarello' },
  { role: 'Art Director', name: 'Greg Galvan' },
  { role: 'Designer', name: 'Taylor Argenzio' },
  { role: 'Front Cover Photograph', name: 'Carl Tremblay' },
  { role: 'Staff Photographer', name: 'Daniel J. van Ackere' },
  { role: 'Additional Photography', name: 'Carl Tremblay, Keller + Keller, and Steve Klise' },
  { role: 'Food Styling', name: 'Catrine Kelty, Marie Piraino' },
  { group: 'Photoshoot Kitchen Team', role: 'Associate Editor', name: "Chris O'Connor" },
  { group: 'Photoshoot Kitchen Team', role: 'Assistant Test Cooks', name: 'Daniel Cellucci, Sara Mayer' },
  { role: 'Copyeditor', name: 'Jeffrey Schier' },
  { role: 'Indexer', name: 'Elizabeth Parson' },
]
eq('Comfort Food Makeovers: the fields match what is stored today', rolesFromCredits(comfort), {
  editor: 'Lori Galvin', art_director: 'Greg Galvan', designer: 'Taylor Argenzio',
  cover_photographer: 'Carl Tremblay', photographer: 'Daniel J. van Ackere',
  food_stylist: 'Catrine Kelty, Marie Piraino',
})
const gourmet = [
  { role: 'Managing Editor', name: 'Linda Brandt' },
  { role: 'Book & Photo Designer', name: 'Bernie Schimbke' },
  { role: 'Photographer', name: 'Nikolay Zûrek' },
  { role: 'Typographer', name: 'Ned Takahashi' },
  { role: 'Food Stylist', name: 'Bernie Schimbke' },
  { role: 'Chef', name: 'Amy McKenzie' },
  { role: 'Back Cover Portrait', name: 'Bill Lyle' },
  { role: 'Print Coordinator', name: 'Interprint' },
  { role: 'Props Provided By', name: 'Pierre Deux, Hilary Thatz, Crate & Barrel, Macys California, Inc.' },
]
eq("Today's Gourmet: the fields match what is stored today", rolesFromCredits(gourmet), {
  editor: 'Linda Brandt', designer: 'Bernie Schimbke', photographer: 'Nikolay Zûrek', food_stylist: 'Bernie Schimbke',
})
eq('the first heading for a role wins', rolesFromCredits([{ role: 'Photographer', name: 'A' }, { role: 'Photography', name: 'B' }]), { photographer: 'A' })
eq('every translator is kept', rolesFromCredits([{ role: 'Translator', name: 'A' }, { role: 'Translated by', name: 'B' }]), { translators: 'A; B' })
eq('a comma inside one translator line is not a new name', rolesFromCredits([{ role: 'Translator', name: 'John Smith, Jr.' }, { role: 'Translated by', name: 'Mary Jones' }]), { translators: 'John Smith, Jr.; Mary Jones' })
eq('no credits, no fields', rolesFromCredits([]), {})

// ── cleanCredits ──
eq('kept as given, trimmed, group only when set', cleanCredits([{ role: ' Designer ', name: ' Taylor Argenzio ', group: '' }]),
  { value: [{ role: 'Designer', name: 'Taylor Argenzio' }] })
eq('the group is kept', cleanCredits([{ group: 'Photoshoot Kitchen Team', role: 'Associate Editor', name: 'Chris' }]),
  { value: [{ group: 'Photoshoot Kitchen Team', role: 'Associate Editor', name: 'Chris' }] })
eq('a line with no name is dropped', cleanCredits([{ role: 'Designer', name: '' }, { role: 'Chef', name: 'Amy' }]),
  { value: [{ role: 'Chef', name: 'Amy' }] })
eq('a line with no role is dropped', cleanCredits([{ role: '', name: 'Amy' }]), { value: [] })
eq('an empty list clears', cleanCredits([]), { value: [] })
eq('not a list is refused', cleanCredits('Designer: Taylor'), { error: 'Credits must be a list.' })
eq('an entry that is not an object is refused', cleanCredits(['Designer']), { error: 'Each credit needs a role and a name.' })
eq('more than 150 lines is refused', cleanCredits(Array.from({ length: 151 }, () => ({ role: 'a', name: 'b' }))), { error: 'Too many credits (151; at most 150).' })
eq('a long name is cut at 300 characters', cleanCredits([{ role: 'a', name: 'x'.repeat(400) }]).value[0].name.length, 300)

// ── Two more pages (sent 2026-12-14): The Food of China (Murdoch Books, 2001)
// and The Heritage of Spanish Cooking (Random House, 1992). Both print
// "Design concept" before "Designer"; the Designer line is the designer.
// "Stylist" alone is the food stylist (owner's decision, 2026-12-14).
eq('Stylist', roleOf('Stylist'), 'food_stylist')
eq('Stylists', roleOf('Stylists:'), 'food_stylist')
eq('near miss: Design Concept is not the designer', roleOf('Design Concept'), null)
eq('near miss: Design concept (lower case)', roleOf('Design concept'), null)
eq("near miss: Stylist's Assistants", roleOf("Stylist's Assistants"), null)
eq('near miss: Hair Stylist is not food styling', roleOf('Hair Stylist'), null)
eq('Food photographer', roleOf('Food photographer'), 'photographer')
eq('Senior editor', roleOf('Senior editor'), 'editor')
eq('near miss: Editorial assistant', roleOf('Editorial assistant'), null)
eq('near miss: Copy-editors', roleOf('Copy-editors'), null)
eq('near miss: Picture researcher', roleOf('Picture researcher'), null)
eq('near miss: Caption writer', roleOf('Caption writer'), null)
for (const h of ['Publishing Manager', 'Publisher', 'Chief Executive', 'Recipes', 'Additional Recipes', 'Interpreter', 'Map', 'Production', 'Indexer']) {
  eq(`no field: ${h}`, roleOf(h), null)
}
unsure('Concept and Design', roleOf('Concept and Design'))

const foodOfChina = [
  { role: 'Publishing Manager', name: 'Kay Halsey' },
  { role: 'Food Editor', name: 'Lulu Grimes' },
  { role: 'Design Concept', name: 'Marylouise Brammer' },
  { role: 'Designer', name: 'Susanne Geppert' },
  { role: 'Editor', name: 'Justine Harding' },
  { role: 'Photographer', name: 'Jason Lowe' },
  { role: 'Stylist', name: 'Sarah de Nardi' },
  { role: "Stylist's Assistants", name: 'Ross Dobson, Shaun Arantz, Olivia Lowndes' },
  { role: 'Recipes', name: 'Deh-Ta Hsiung, Nina Simonds' },
  { role: 'Additional Recipes', name: 'Wendy Quisumbing' },
  { role: 'Interpreter', name: 'Anna Bryant' },
  { role: 'Map', name: 'Rosanna Vecchio' },
  { role: 'Publisher', name: 'Kay Scarlett' },
  { role: 'Chief Executive', name: 'Juliet Rogers' },
]
eq('The Food of China: role fields', rolesFromCredits(foodOfChina), {
  designer: 'Susanne Geppert', editor: 'Justine Harding', photographer: 'Jason Lowe', food_stylist: 'Sarah de Nardi',
})
const heritageOfSpanishCooking = [
  { role: 'Publisher', name: 'Elaine Russell' },
  { role: 'Managing editor', name: 'Dawn Titmus' },
  { role: 'Senior editor', name: 'Ariana Klepac' },
  { role: 'Editorial assistant', name: 'Margaret Whiskin' },
  { role: 'Translator', name: 'Annie Bennett' },
  { role: 'Copy-editors', name: 'Mary Flower, Jill Wayment, Roderic Campbell' },
  { role: 'Picture researcher', name: 'Teresa Avellanosa' },
  { role: 'Design concept', name: 'Susan Kinealy' },
  { role: 'Designer', name: 'Catherine Martin' },
  { role: 'Food photographer', name: 'Alejandro Pradera' },
  { role: 'Caption writer', name: 'Roderic Campbell' },
  { role: 'Indexer', name: 'Garry Cousins' },
  { role: 'Production', name: 'Jane Hazell' },
]
eq('The Heritage of Spanish Cooking: role fields', rolesFromCredits(heritageOfSpanishCooking), {
  editor: 'Dawn Titmus', translators: 'Annie Bennett', designer: 'Catherine Martin', photographer: 'Alejandro Pradera',
})

// ── Three more pages (sent 2026-12-14): The Italian cookbook (Hermes House,
// 1999), a Spanish edition (Parragon, 2007) and Exploring the Hospitality
// Industry (Pearson, 2016). Home economists are food stylists (owner, 2026-12-14).
eq('Home Economists', roleOf('Home Economists:'), 'food_stylist')
eq('Home Economist', roleOf('Home Economist'), 'food_stylist')
eq('near miss: Assistant Home Economist', roleOf('Assistant Home Economist'), null)
eq("near miss: Home Economist's Assistant", roleOf("Home Economist's Assistant"), null)
eq('near miss: Economist alone', roleOf('Economist'), null)
// Translator headings printed in Spanish, French, Italian and German.
eq('es: Traducción del inglés', roleOf('Traducción del inglés:'), 'translators')
eq('es: Traducido por', roleOf('Traducido por'), 'translators')
eq('es: Traductora', roleOf('Traductora'), 'translators')
eq('fr: Traduit de l’anglais par', roleOf('Traduit de l’anglais par'), 'translators')
eq('fr: Traduction', roleOf('Traduction'), 'translators')
eq('fr: Traductrice', roleOf('Traductrice'), 'translators')
eq('it: Traduzione di', roleOf('Traduzione di'), 'translators')
eq('it: Tradotto da', roleOf('Tradotto dall’inglese da'), 'translators')
eq('de: Übersetzung', roleOf('Übersetzung:'), 'translators')
eq('de: Aus dem Englischen übersetzt von', roleOf('Aus dem Englischen übersetzt von'), 'translators')
eq('de: Übersetzerin', roleOf('Übersetzerin'), 'translators')
eq('de: Übersetzerinnen', roleOf('Übersetzerinnen'), 'translators')
eq('near miss: Rückübersetzung (back-translation) is not the translator', roleOf('Rückübersetzung'), null)
eq('near miss: Übersetzungsrechte (translation rights) is not the translator', roleOf('Übersetzungsrechte'), null)
eq('near miss: Tradición is not a translation', roleOf('Tradición'), null)
eq('near miss: Tradizione is not a translation', roleOf('Tradizione'), null)
eq('near miss: Übersicht is not a translation', roleOf('Übersicht'), null)
eq('near miss: Trade edition', roleOf('Trade edition'), null)
eq('near miss: Revisión de la traducción is not the translator', roleOf('Revisión de la traducción'), null)
eq('no field: Redacción y maquetación', roleOf('Redacción y maquetación'), null)
for (const h of ['Program Manager', 'SVP Field Marketing, NA', 'Senior Marketing Coordinator', 'Digital Studio Team Lead, Careers', 'Multimedia Production Coordinator', 'Cover Art', 'Procurement Specialist', 'Full-Service Project Management', 'Composition', 'Printer/Binder', 'Cover Printer', 'Text Font']) {
  eq(`no field: ${h}`, roleOf(h), null)
}
unsure('Home Economics Consultant', roleOf('Home Economics Consultant'))
unsure('Revisión técnica', roleOf('Revisión técnica'))

const hermesItalian = [
  { role: 'Publisher', name: 'Joanna Lorenz' },
  { role: 'Senior Editor', name: 'Linda Fraser' },
  { role: 'Designers', name: 'Siân Keogh, Patrick McLeavey and Ian Sandom' },
  { role: 'Photographers', name: 'William Adams-Lingwood, Amanda Heywood and Janine Hosegood (cut-outs)' },
  { role: 'Home Economists', name: 'Carla Capalbo and Lucy McKelvie' },
  { role: 'Stylists', name: 'Carla Capalbo, Amanda Heywood and Marian Price' },
]
// The first food stylist line wins, as for every field.
eq('Hermes House Italian: role fields', rolesFromCredits(hermesItalian), {
  editor: 'Linda Fraser',
  designer: 'Siân Keogh, Patrick McLeavey and Ian Sandom',
  photographer: 'William Adams-Lingwood, Amanda Heywood and Janine Hosegood (cut-outs)',
  food_stylist: 'Carla Capalbo and Lucy McKelvie',
})
const parragonSpanish = [
  { role: 'Traducción del inglés', name: 'Natàlia Solé para Equipo de Edición, S. L., Barcelona' },
  { role: 'Redacción y maquetación', name: 'Equipo de Edición, S.L., Barcelona' },
]
eq('Parragon Spanish edition: role fields', rolesFromCredits(parragonSpanish), {
  translators: 'Natàlia Solé para Equipo de Edición, S. L., Barcelona',
})
const pearsonHospitality = [
  { role: 'Executive Editor', name: 'Daryl Fox' },
  { role: 'Editorial Director', name: 'Andrew Gilfillan' },
  { role: 'Editorial Assistant', name: 'Lara Dimmick' },
  { role: 'Team Lead of Program Management, Workforce Readiness', name: 'Laura Weaver' },
  { role: 'Program Manager', name: 'Susan Watkins' },
  { role: 'SVP Field Marketing, NA', name: 'David Gesell' },
  { role: 'Executive Marketing Manager, Careers and Associations', name: 'Ramona Elmer' },
  { role: 'Senior Marketing Manager, Careers and Associations', name: 'Darcy Betts' },
  { role: 'Senior Marketing Coordinator', name: 'Alicia Wozniak' },
  { role: 'Team Lead of Project Management, Workforce Readiness', name: 'JoEllen Gohr' },
  { role: 'Project Manager', name: 'Kris Roach' },
  { role: 'Digital Studio Team Lead, Careers', name: 'Rachel Collett' },
  { role: 'Digital Studio Project Manager, Careers', name: 'Leslie Brado' },
  { role: 'Multimedia Production Coordinator', name: 'April Cleland' },
  { role: 'Senior Art Director', name: 'Diane Y. Ernsberger' },
  { role: 'Cover Art', name: 'Shutterstock' },
  { role: 'Cover Designer', name: 'Studio Montage' },
  { role: 'Procurement Specialist', name: 'Deidra Skahill' },
  { role: 'Full-Service Project Management', name: 'Lumina Datamatics, Inc.' },
  { role: 'Composition', name: 'Lumina Datamatics, Inc.' },
  { role: 'Printer/Binder', name: 'Courier/Kendallville' },
  { role: 'Cover Printer', name: 'Courier/Kendallville' },
  { role: 'Text Font', name: 'Helvetica Neue LT Std' },
]
eq('Pearson Hospitality: role fields', rolesFromCredits(pearsonHospitality), {
  editor: 'Daryl Fox', art_director: 'Diane Y. Ernsberger', cover_designer: 'Studio Montage',
})

if (failed) { console.log(`${failed} failed`); process.exit(1) }
console.log('all passed')
