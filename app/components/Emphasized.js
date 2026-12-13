import { splitEmphasis } from '@/lib/emphasis.mjs'

// Displays stored text with *Title* shown in italics. The stored text is not
// changed; the editor still shows the stars.
export default function Emphasized({ text }) {
  return splitEmphasis(text).map((s, i) => (s.em ? <em key={i}>{s.text}</em> : s.text))
}
