import { withRevalidate } from '@/lib/revalidate'
import { supabase } from '@/lib/supabase'
import { errorResponse } from '@/lib/api-error.mjs'
import { wikiMatchesPerson } from '@/lib/person-match.mjs'
import { AI_MODEL, AI_THINKING, replyText } from '@/lib/ai-model.mjs'

// Time limit in seconds on Vercel: one short Claude answer.
export const maxDuration = 60

async function fetchWikipediaSummary(name) {
  try {
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(name.replace(/\s+/g, '_'))}`,
      { cache: 'no-store' }
    )
    if (!res.ok) return null
    return await res.json()
  } catch { return null }
}

async function fetchLinkedBooks(chefId) {
  try {
    const { data } = await supabase
      .from('book_chefs')
      .select('books(title, publication_year)')
      .eq('chef_id', chefId)
      .limit(15)
    return (data || []).map(d => d.books).filter(Boolean)
  } catch { return [] }
}

async function _POST(request, { params }) {
  const { id } = await params
  const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY
  if (!ANTHROPIC_KEY) {
    return Response.json({ error: 'ANTHROPIC_API_KEY not configured' }, { status: 500 })
  }

  const { data: chef } = await supabase
    .from('chefs')
    .select('id, full_name, bio, nationality, birth_year, death_year, restaurants, specialties')
    .eq('id', id)
    .single()

  if (!chef) return Response.json({ error: 'Chef not found' }, { status: 404 })

  const [wiki, books] = await Promise.all([
    fetchWikipediaSummary(chef.full_name),
    fetchLinkedBooks(id),
  ])
  // Same name, and about food or naming one of their books — not a namesake
  const wikiBio = wikiMatchesPerson(wiki, chef.full_name, books.map(b => b.title)) ? wiki.extract : null

  const context = [
    `Name: ${chef.full_name}`,
    chef.nationality && `Nationality: ${chef.nationality}`,
    chef.birth_year && `Birth year: ${chef.birth_year}`,
    chef.death_year && `Death year: ${chef.death_year}`,
    chef.restaurants && `Restaurants: ${chef.restaurants}`,
    chef.specialties && `Specialties: ${chef.specialties}`,
  ].filter(Boolean).join('\n')

  const bookList = books.length
    ? `\n\nBooks by or about this chef in the collection:\n${books.map(b => `- ${b.title}${b.publication_year ? ` (${b.publication_year})` : ''}`).join('\n')}`
    : ''

  const sources = []
  if (chef.bio) sources.push(`Current saved bio:\n${chef.bio}`)
  if (wikiBio) sources.push(`Wikipedia extract:\n${wikiBio}`)

  const sourceText = sources.length
    ? `\n\nReference text from external sources (use as factual grounding, rewrite — do not just copy):\n\n${sources.join('\n\n---\n\n')}`
    : ''

  const prompt = `You are a cookbook librarian writing a polished biographical note for a personal cookbook collection's chef profile.

Chef metadata:
${context}${bookList}
${sourceText}

Write a 3-4 sentence biography covering:
- Their cuisine, technique, or culinary tradition (French classical, Nordic, Sichuanese, pastry, etc.)
- Career highlights (restaurants, Michelin stars, TV work, mentors, cookbooks)
- Their distinctive contribution, style, or influence on cooking

Rules:
- Write in factual, neutral library-catalog prose. No marketing fluff ("world-renowned", "legendary", "must-visit") and no first-person.
- Do not invent specifics (star counts, dates, restaurant names, awards) unless they appear in the metadata or source text.
- If source text contains marketing language, rewrite into clean prose.
- If you have no real knowledge of this specific chef AND no source text was provided, infer cautiously from the name and books listed. Stay general rather than fabricating.
- Output the bio text only. No preamble, no quotes, no JSON.`

  try {
    const Anthropic = (await import('@anthropic-ai/sdk')).default
    const client = new Anthropic({ apiKey: ANTHROPIC_KEY })

    const aiRes = await client.messages.create({
      model: AI_MODEL,
      thinking: AI_THINKING,
      max_tokens: 500,
      messages: [{ role: 'user', content: prompt }],
    })

    const text = replyText(aiRes).trim()
    if (!text) return Response.json({ error: 'Empty response from AI' }, { status: 500 })

    return Response.json({
      bio: text,
      sources: { wikipedia: !!wikiBio, previous: !!chef.bio, bookCount: books.length },
    })
  } catch (e) {
    return errorResponse('/api/chefs/[id]/describe', e, { status: 502, message: 'The AI request failed', reason: true })
  }
}

export const POST = withRevalidate(_POST)
