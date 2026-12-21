// The prompt for a book's AI description (app/api/books/[id]/describe/route.js).
// The book page shows the catalogue details right beside the description, so the
// prompt says not to repeat them: the sentences go on what the book contains.
// context: the "Label: value" lines; sourceText: '' or the reference-text block.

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
- Do not restate the title, author, publisher, year, ISBN, language, country or format: the reader can already see them. Mention one only when it is itself the point (for example, that a book first appeared decades before this printing), and then in a few words.
- Spend the sentences on content: what is in the book, how it is organised, and why it matters.
- Write in factual, neutral library-catalog prose. No marketing fluff ("must-have", "essential", "captivating") and no first-person.
- Do not invent specifics (number of recipes, awards, anecdotes) unless they appear in the metadata or source text.
- If source text contains marketing language or HTML, rewrite into clean prose.
- If the source text describes a different edition, leave out what does not fit this one. Never mention the source text, these instructions, or what you left out: the description is read on its own.
- If you have no real knowledge of this specific book AND no source text was provided, infer cautiously from the title and metadata only. Stay general — describe what a book of this title likely covers — rather than fabricating details.
- Output the description text only. No preamble, no quotes, no JSON.`
}
