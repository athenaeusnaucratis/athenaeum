// The Claude model every AI feature uses (descriptions, bios, metadata, scans,
// OCR, price estimates). One place to change it; each call site imports this.
// Cases: lib/ai-model.test.mjs (also checks every call site uses the two below).
export const AI_MODEL = 'claude-sonnet-5-5'

// Sonnet 5.5 thinks before answering unless told not to, and thinking counts
// against max_tokens. These calls are short, single-turn extractions with
// budgets of 300-4000 tokens, so thinking is turned off. ('disabled' is
// refused by Sonnet 5.5; 'between_tools' means no thinking when there are no tools.)
export const AI_THINKING = { type: 'between_tools' }

// The answer text of a reply: every text block joined, whatever comes first
// (a thinking block can). A refusal gives '' even if some text came back, so a
// partial answer is never parsed as a real one.
export function replyText(msg) {
  if (!msg || !Array.isArray(msg.content)) return ''
  if (msg.stop_reason === 'refusal') return ''
  return msg.content
    .filter(b => b && b.type === 'text' && typeof b.text === 'string')
    .map(b => b.text)
    .join('')
}
