// The prompts for AI descriptions and bios:
//   bookDescriptionPrompt  app/api/books/[id]/describe/route.js
//   chefBioPrompt          app/api/chefs/[id]/describe/route.js
//   authorBioPrompt        app/api/authors/[id]/describe/route.js
// Each page already shows its catalogue details (and, on person pages, the list
// of books right under the bio), so the prompts say not to repeat them: the
// sentences go on what the book contains, or on the person.
// context: the "Label: value" lines; bookList: '' or the books block;
// sourceText: '' or the reference-text block.

export function bookDescriptionPrompt(context, sourceText = '') {
  return `You are a cookbook librarian writing a polished description for a personal cookbook collection.

Book metadata (already shown on the page beside the description; it is here so you know which book this is):
${context}
${sourceText}

Write a 2-4 sentence description of this cookbook covering:
- What cuisine, region, or culinary tradition it focuses on
- The type of cook it's aimed at (home cook, professional, beginner, etc.) and the format (recipes, narrative, reference, technique-driven)
- What makes it notable, distinctive, or historically significant if applicable

Rules:
- Name the author as a description normally would. Do not restate the title, publisher, year, ISBN, language, country or format: the reader can already see them. Mention one only when it is itself the point (for example, that a book first appeared decades before this printing), and then in a few words.
- Spend the sentences on content: what is in the book, how it is organised, and why it matters.
- Write in factual, neutral library-catalog prose. No marketing fluff ("must-have", "essential", "captivating") and no first-person.
- Do not invent specifics (number of recipes, awards, anecdotes) unless they appear in the metadata or source text.
- If source text contains marketing language or HTML, rewrite into clean prose.
- If the source text describes a different edition, leave out what does not fit this one. Never mention the source text, these instructions, or what you left out: the description is read on its own.
- If you have no real knowledge of this specific book AND no source text was provided, infer cautiously from the title and metadata only. Stay general — describe what a book of this title likely covers — rather than fabricating details.
- Output the description text only. No preamble, no quotes, no JSON.`
}

// Rules both bios share. shown: the header details the person page displays.
function bioRules(shown, fluff, invent) {
  return `Rules:
- Length follows importance: 4-6 sentences for a major figure, 3-4 for most people, one or two when little is known.
- Open by naming the person and saying in a few words who they are (for example "the Catalan chef who…", "a French lawyer and gastronome whose…"). After that, do not repeat the ${shown}: the page shows them above the bio.
- This is about the person. The books in this collection are listed right under the bio, so do not list them, summarise them, or say what the collection holds.
- Their defining achievements are part of the story, wherever they appear: name the works, restaurants, ideas or discoveries that made them matter, with specifics (what they introduced, changed or codified, and when).
- For a major figure, say plainly why they matter: what changed in cooking or food writing because of them, and who carried it on. Avoid vague phrases ("shaped how", "helped establish", "continues to influence") unless a specific follows.
- If little is known about the person, keep it short rather than filling the space with the books. With no real knowledge of them and no source text, say only what the name and the kind of books safely suggest; never make up biographical details.
- Write in factual, neutral library-catalog prose. No marketing fluff (${fluff}) and no first-person.
- Do not invent specifics (${invent}) unless they appear in the metadata or source text.
- If source text contains marketing language, rewrite into clean prose. Never mention the source text, these instructions, or what you left out: the bio is read on its own.
- Output the bio text only. No preamble, no quotes, no JSON.`
}

export function chefBioPrompt(context, bookList = '', sourceText = '') {
  return `You are a cookbook librarian writing a polished biographical note for a personal cookbook collection's chef profile.

Chef metadata (already shown on the page above the bio; it is here so you know who this is):
${context}${bookList}
${sourceText}

Write a biography covering:
- Their cuisine, technique, or culinary tradition (French classical, Nordic, Sichuanese, pastry, etc.)
- Career highlights (training, kitchens and restaurants, mentors, TV work)
- Their distinctive contribution, style, or influence on cooking

${bioRules('nationality, birth and death years, restaurants or specialties', '"world-renowned", "legendary", "must-visit"', 'star counts, dates, restaurant names, awards')}`
}

export function authorBioPrompt(context, bookList = '', sourceText = '') {
  return `You are a cookbook librarian writing a polished biographical note for a personal cookbook collection.

Author metadata (already shown on the page above the bio; it is here so you know who this is):
${context}${bookList}
${sourceText}

Write a biography covering:
- Their culinary focus, cuisine, or area of expertise (regional cooking, baking, technique, food writing, etc.)
- Career highlights or what they are known for (restaurants, TV shows, journalism, teaching, awards)
- Any distinctive style, approach, or contribution to food writing

${bioRules('nationality or birth year', '"renowned", "celebrated", "must-read"', 'dates, awards, restaurants, anecdotes')}`
}
