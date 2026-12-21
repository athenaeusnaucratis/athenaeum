// Cases for lib/ai-model.mjs: replyText, which reads the answer out of a Claude
// reply by block type (Sonnet 5.5 can put a thinking block first, so
// content[0].text is not the answer), and a guard over every AI call site.
// Written before the helper. Run: node lib/ai-model.test.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { AI_MODEL, AI_THINKING, replyText } from './ai-model.mjs'

let failed = 0
let decided = 0
const show = v => JSON.stringify(v)
function eq(name, got, want) {
  decided++
  if (show(got) !== show(want)) { failed++; console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`) }
}
function unsure(name, got) { console.log(`unsure  ${name} -> ${show(got)}`) }

const text = t => ({ type: 'text', text: t })
const thinking = (t = '') => ({ type: 'thinking', thinking: t, signature: 'sig' })
const reply = (content, stop_reason = 'end_turn') => ({ type: 'message', role: 'assistant', content, stop_reason })

// ── must pass: the answer text, wherever it sits ──
eq('one text block', replyText(reply([text('A short bio.')])), 'A short bio.')
eq('thinking first, then text', replyText(reply([thinking('hmm'), text('{"mid": 12}')])), '{"mid": 12}')
eq('omitted thinking (empty) first', replyText(reply([thinking(''), text('Answer')])), 'Answer')
eq('redacted thinking first', replyText(reply([{ type: 'redacted_thinking', data: 'xyz' }, text('Answer')])), 'Answer')
eq('two text blocks joined as one', replyText(reply([text('{"low": 1, '), text('"mid": 2}')])), '{"low": 1, "mid": 2}')
eq('text, thinking, text', replyText(reply([text('A'), thinking('x'), text('B')])), 'AB')
eq('whitespace kept (callers trim)', replyText(reply([text('  padded \n')])), '  padded \n')
eq('plain JSON from fetch, same shape', replyText(JSON.parse('{"content":[{"type":"text","text":"ok"}],"stop_reason":"end_turn"}')), 'ok')
eq('stopped at max_tokens, text so far', replyText(reply([text('{"low": 1')], 'max_tokens')), '{"low": 1')

// ── must fail: no answer text, so '' ──
eq('null', replyText(null), '')
eq('undefined', replyText(undefined), '')
eq('empty object', replyText({}), '')
eq('content is a string', replyText({ content: 'Answer' }), '')
eq('content empty', replyText(reply([])), '')
eq('thinking only (ran out of tokens while thinking)', replyText(reply([thinking('long')], 'max_tokens')), '')
eq('refusal, no content', replyText(reply([], 'refusal')), '')
eq('refusal with some text', replyText(reply([text('I can help with part of')], 'refusal')), '')
eq('text block whose text is null', replyText(reply([{ type: 'text', text: null }])), '')
eq('near miss: thinking block carrying a text field', replyText(reply([{ type: 'thinking', text: 'not the answer' }])), '')
eq('near miss: tool_use block carrying a text field', replyText(reply([{ type: 'tool_use', text: 'x', input: {} }])), '')
eq('near miss: type "Text" in capitals', replyText(reply([{ type: 'Text', text: 'x' }])), '')
eq('API error body', replyText({ type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } }), '')
eq('null block in content', replyText(reply([null, text('Answer')])), 'Answer')

// ── unsure: a judgment call, shown not asserted ──
unsure('stopped at the context limit, text so far', replyText(reply([text('partial')], 'model_context_window_exceeded')))
unsure('paused turn with text', replyText(reply([text('partial')], 'pause_turn')))

// ── the settings every call sends ──
eq('model is Sonnet 5.5', AI_MODEL, 'claude-sonnet-5-5')
eq('thinking off for these short calls', AI_THINKING, { type: 'between_tools' })

// ── guard: every AI call site sends AI_THINKING and reads replies with replyText ──
function files(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) out.push(...files(p))
    else if (/\.(js|mjs)$/.test(name) && !name.endsWith('.test.mjs')) out.push(p)
  }
  return out
}
const root = new URL('..', import.meta.url).pathname
let sites = 0
for (const f of [...files(join(root, 'app')), ...files(join(root, 'lib'))]) {
  const src = readFileSync(f, 'utf8')
  const calls = (src.match(/messages\.create\(|api\.anthropic\.com\/v1\/messages/g) || []).length
  if (!calls) continue
  sites += calls
  const rel = f.slice(root.length)
  const thinkingUses = (src.match(/thinking:\s*AI_THINKING/g) || []).length
  if (thinkingUses !== calls) { failed++; console.log(`FAIL ${rel}: ${calls} AI call(s), ${thinkingUses} send thinking: AI_THINKING`) }
  if (/content\??\.?\[0\]/.test(src)) { failed++; console.log(`FAIL ${rel}: reads content[0]; use replyText`) }
  if (/anthropic-version['"]?\s*:\s*['"]2023-06-01/.test(src)) { failed++; console.log(`FAIL ${rel}: still sends anthropic-version 2023-06-01`) }
}
console.log(`AI call sites scanned: ${sites} (expected 12)`)
if (sites !== 12) { failed++; console.log('FAIL call-site count changed; check the new site and update the expected count') }

// ── guard: a route that waits on Claude or the price lookup sets its own time limit ──
let slowRoutes = 0
for (const f of files(join(root, 'app')).filter(p => p.endsWith('route.js'))) {
  const src = readFileSync(f, 'utf8')
  if (!/messages\.create\(|lookupBookPrice\(/.test(src)) continue
  slowRoutes++
  const m = src.match(/^export const maxDuration = (\d+)$/m)
  if (!m) { failed++; console.log(`FAIL ${f.slice(root.length)}: no export const maxDuration`) }
  else if (+m[1] < 30 || +m[1] > 300) { failed++; console.log(`FAIL ${f.slice(root.length)}: maxDuration ${m[1]} outside 30-300`) }
}
console.log(`slow routes scanned: ${slowRoutes} (expected 11)`)
if (slowRoutes !== 11) { failed++; console.log('FAIL slow-route count changed; check the new route and update the expected count') }

console.log(`${decided} decided cases, ${failed} failed`)
process.exit(failed ? 1 : 0)
