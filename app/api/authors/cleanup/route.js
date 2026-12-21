import { withRevalidate } from '@/lib/revalidate'
import { supabaseAdmin } from '@/lib/supabase'
import { cleanName } from '@/lib/find-or-create.mjs'
import { fileAs } from '@/lib/author-sort.mjs'
import { readJson } from '@/lib/body.mjs'
import { AI_MODEL, AI_THINKING, replyText } from '@/lib/ai-model.mjs'
import { readAll } from '@/lib/read-all.mjs'

// Time limit in seconds on Vercel: one Claude answer of up to 4096 tokens.
export const maxDuration = 120

async function _POST() {
  const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY
  if (!ANTHROPIC_KEY) return Response.json({ error: 'No API key' }, { status: 500 })

  const { data: authors } = await readAll(() => supabaseAdmin
    .from('authors')
    .select('id, full_name, sort_name')
    .order('full_name')
    .order('id'))

  if (!authors?.length) return Response.json({ error: 'No authors' }, { status: 404 })

  const names = authors.map(a => ({ id: a.id, name: a.full_name }))

  const Anthropic = (await import('@anthropic-ai/sdk')).default
  const client = new Anthropic({ apiKey: ANTHROPIC_KEY })

  // Process in batches of 80
  const batchSize = 80
  const allFixes = []

  for (let i = 0; i < names.length; i += batchSize) {
    const batch = names.slice(i, i + batchSize)
    const nameList = batch.map((n, idx) => `${idx}. "${n.name}"`).join('\n')

    const aiRes = await client.messages.create({
      model: AI_MODEL,
      thinking: AI_THINKING,
      max_tokens: 4096,
      messages: [{
        role: 'user',
        content: `You are cleaning up an author database for a cookbook library. For each author name below, determine:

1. Is this a real human author name? Flag as "delete" if it's:
   - Garbage/symbols ("—", "?", "##")
   - A publisher/organization ("Better Homes And Gardens", "Williams-Sonoma", "Cook's Illustrated Magazine", "Junior League")
   - Generic/unknown ("Various", "Author Unknown", "Miscellaneous", "Unknown")
   - Multiple authors crammed together with commas ("Bill Jamison, Cheryl Alters Jamison") — these should be split but for now flag as "split"

2. If it IS a valid human name, normalize it to "Firstname Lastname" format:
   - "Surname, Firstname" → "Firstname Surname"
   - "Chiarello Michael" → "Michael Chiarello"
   - Fix obvious encoding issues ("André" from "AndrÃ©")
   - Keep multi-part names natural: "Andoni Luis Aduriz" stays as is
   - If there are initials that seem truncated ("Henry A.", "Robert C."), keep as-is

3. Generate a proper sort_name in "Lastname, Firstname" format

Return a JSON array with ONLY entries that need changes. Each entry:
{"index": 0, "action": "fix"|"delete"|"split", "full_name": "corrected name", "sort_name": "Lastname, Firstname", "note": "reason"}

For "delete" entries, still include full_name/sort_name as-is.
For "split" entries, include full_name as the FIRST author only, and note the others.

If a name is already correct in "Firstname Lastname" format, DO NOT include it.

Names:
${nameList}

Return ONLY the JSON array, no explanation.`
      }],
    })

    const aiText = replyText(aiRes)
    const jsonMatch = aiText.match(/\[[\s\S]*\]/)
    if (jsonMatch) {
      try {
        const fixes = JSON.parse(jsonMatch[0])
        for (const fix of fixes) {
          const author = batch[fix.index]
          if (author) {
            allFixes.push({ ...fix, id: author.id, original: author.name })
          }
        }
      } catch (e) {
        console.error('JSON parse error in batch', i, e.message)
      }
    }
  }

  return Response.json({ fixes: allFixes, total: authors.length })
}

// Apply fixes
async function _PATCH(request) {
  const read = await readJson(request)
  if (read.error) return read.error
  const { fixes } = read.body
  if (!fixes?.length) return Response.json({ error: 'No fixes provided' }, { status: 400 })

  const results = { updated: 0, deleted: 0, errors: [] }

  for (const fix of fixes) {
    try {
      // Supabase returns errors rather than throwing them, so each step is
      // checked; a failure is recorded and that fix is skipped.
      if (fix.action === 'delete') {
        // Remove book_authors links first, then delete author
        const { error: linkError } = await supabaseAdmin.from('book_authors').delete().eq('author_id', fix.id)
        if (linkError) throw linkError
        const { error: delError } = await supabaseAdmin.from('authors').delete().eq('id', fix.id)
        if (delError) throw delError
        results.deleted++
      } else if (fix.action === 'fix' || fix.action === 'split') {
        const full_name = cleanName(fix.full_name)
        if (!full_name) throw new Error('empty full_name')
        const { error: updError } = await supabaseAdmin
          .from('authors')
          .update({ full_name, sort_name: cleanName(fix.sort_name) || fileAs(full_name) })
          .eq('id', fix.id)
        if (updError) throw updError
        results.updated++
      }
    } catch (e) {
      console.error('/api/authors/cleanup', fix.id, e?.message)
      results.errors.push({ id: fix.id, error: 'not saved' })
    }
  }

  return Response.json(results)
}

export const POST = withRevalidate(_POST)
export const PATCH = withRevalidate(_PATCH)
