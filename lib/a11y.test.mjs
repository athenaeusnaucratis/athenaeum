// Accessibility checks over app/: text no smaller than 0.7rem, no outline: none,
// every <label> tied to a control, muted text readable on cards (4.5:1).
// The detectors get their own cases first. Run: node lib/a11y.test.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
let failed = 0
const show = v => JSON.stringify(v)
const eq = (name, got, want) => { if (show(got) !== show(want)) { failed++; console.log(`FAIL ${name}\n  got  ${show(got)}\n  want ${show(want)}`) } }
const unsure = (name, got) => console.log(`unsure  ${name} -> ${show(got)}`)

// ── detectors ──
const MIN_REM = 0.7, PX_PER_REM = 16
// Font sizes below 0.7rem (or 11.2px) in CSS text or a JS style object.
export function smallFontSizes(src) {
  const out = []
  const re = /font-?[sS]ize\s*:\s*['"]?(?<![\d.])(\d*\.?\d+)(rem|px)\b/g
  for (const m of src.matchAll(re)) {
    const rem = m[2] === 'px' ? Number(m[1]) / PX_PER_REM : Number(m[1])
    if (rem < MIN_REM) out.push(m[1] + m[2])
  }
  return out
}
export const outlineNone = src => [...src.matchAll(/outline\s*:\s*['"]?(none|0)\b/g)].map(m => m[0])
// <label> with neither htmlFor nor a control inside it.
export function looseLabels(src) {
  const out = []
  for (const m of src.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label>/g)) {
    if (/\bhtmlFor=/.test(m[1])) continue
    if (/<(input|select|textarea)\b/.test(m[2])) continue
    out.push(m[0].replace(/\s+/g, ' ').slice(0, 60))
  }
  return out
}
// WCAG 2 contrast ratio of two #rrggbb colours.
export function contrast(a, b) {
  const lum = h => {
    const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100
}

// ── detector cases ──
// smallFontSizes: must flag
eq('0.6rem in CSS', smallFontSizes('font-size: 0.6rem;'), ['0.6rem'])
eq('.62rem without the zero', smallFontSizes('font-size:.62rem'), ['.62rem'])
eq('JS style object', smallFontSizes("fontSize: '0.55rem'"), ['0.55rem'])
eq('0.68rem just under', smallFontSizes('font-size: 0.68rem'), ['0.68rem'])
eq('9px', smallFontSizes('font-size: 9px'), ['9px'])
eq('two on one line', smallFontSizes('a{font-size:.5rem} b{font-size: 0.65rem}'), ['.5rem', '0.65rem'])
// smallFontSizes: must not flag (near misses)
eq('1.6rem is not .6rem', smallFontSizes('font-size: 1.6rem'), [])
eq('10.6rem is not .6rem', smallFontSizes('font-size: 10.6rem'), [])
eq('exactly 0.7rem', smallFontSizes('font-size: 0.7rem'), [])
eq('0.75rem', smallFontSizes('font-size: 0.75rem'), [])
eq('12px', smallFontSizes('font-size: 12px'), [])
eq('the variable', smallFontSizes('font-size: var(--text-min)'), [])
eq('letter-spacing 0.2rem is not a font size', smallFontSizes('letter-spacing: 0.2rem'), [])
unsure('clamp() with a small floor', smallFontSizes('font-size: clamp(0.6rem, 1vw, 1rem)'))
unsure('0.6em (relative to the parent)', smallFontSizes('font-size: 0.6em'))
// outlineNone
eq('outline: none', outlineNone('outline: none;'), ['outline: none'])
eq("outline: 'none'", outlineNone("outline: 'none',"), ["outline: 'none"])
eq('outline: 0', outlineNone('outline:0;'), ['outline:0'])
eq('outline-offset is fine', outlineNone('outline-offset: 0;'), [])
eq('a visible outline is fine', outlineNone('outline: 2px solid red'), [])
// looseLabels
eq('label with htmlFor', looseLabels('<label htmlFor={id}>Name</label>'), [])
eq('label wrapping an input', looseLabels('<label><input type="checkbox" /> Signed</label>'), [])
eq('bare label', looseLabels('<label>Name</label>'), ['<label>Name</label>'])
eq('label with style but no target', looseLabels("<label style={{ a: 1 }}>Email</label>").length, 1)
eq('label whose text mentions input', looseLabels('<label>Input language</label>').length, 1)
// contrast
eq('black on white', contrast('#000000', '#ffffff'), 21)
eq('same colour', contrast('#8a8070', '#8a8070'), 1)
eq('order does not matter', contrast('#ffffff', '#777777'), contrast('#777777', '#ffffff'))
eq('#777 on white is just under 4.5', contrast('#777777', '#ffffff'), 4.48)

// ── the site ──
const files = []
const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|css)$/.test(f)) files.push(p) } }
walk(join(root, 'app'))
const found = { small: [], outline: [], labels: [] }
for (const f of files) {
  const src = readFileSync(f, 'utf8'), rel = relative(root, f)
  for (const v of smallFontSizes(src)) found.small.push(`${rel} ${v}`)
  for (const v of outlineNone(src)) found.outline.push(`${rel} ${v}`)
  for (const v of looseLabels(src)) found.labels.push(`${rel} ${v}`)
}
const css = readFileSync(join(root, 'app', 'globals.css'), 'utf8')
const cssVar = name => css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1]

eq('font sizes below 0.7rem in app/', found.small.length, 0)
eq('outline: none in app/', found.outline.length, 0)
eq('labels not tied to a control in app/', found.labels.length, 0)
eq('globals.css defines --text-min as 0.7rem', /--text-min:\s*0\.7rem/.test(css), true)
eq('globals.css has a :focus-visible outline', /:focus-visible\s*\{[^}]*outline:\s*[1-9]/.test(css), true)
const muted = cssVar('muted'), card = cssVar('warm-mid'), page = cssVar('parchment')
eq('muted on the card background is at least 4.5:1', contrast(muted, card) >= 4.5, true)
eq('muted on the page background is at least 4.5:1', contrast(muted, page) >= 4.5, true)

if (failed) {
  console.log(`counts: small ${found.small.length}, outline ${found.outline.length}, labels ${found.labels.length}; muted ${muted} on card ${contrast(muted, card)}, on page ${contrast(muted, page)}`)
  console.log(`${failed} failed`); process.exit(1)
}
console.log('all passed')
