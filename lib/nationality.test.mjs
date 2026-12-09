// Fixture for lib/nationality.mjs. Run: node lib/nationality.test.mjs
// nationality(stored) → the adjective used to group chefs, or '' when unknown.
import { nationality } from './nationality.mjs'

let fails = 0
const eq = (name, got, want) => {
  const ok = got === want
  if (!ok) fails++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `\n     got  ${JSON.stringify(got)}\n     want ${JSON.stringify(want)}`}`)
}

// must pass: values stored today (2026-12-08) and their obvious forms
eq('French', nationality('French'), 'French')
eq('France → French', nationality('France'), 'French')
eq('American', nationality('American'), 'American')
eq('Great Britain with trailing space → British', nationality('Great Britain '), 'British')
eq('Switzerland with trailing space → Swiss', nationality('Switzerland '), 'Swiss')
eq('Swiss', nationality('Swiss'), 'Swiss')
eq('Brasil → Brazilian', nationality('Brasil'), 'Brazilian')
eq('Turkiye → Turkish', nationality('Turkiye'), 'Turkish')
eq('Türkiye → Turkish', nationality('Türkiye'), 'Turkish')
eq('Taiwan → Taiwanese', nationality('Taiwan'), 'Taiwanese')
eq('Argentine', nationality('Argentine'), 'Argentine')
eq('lower case', nationality('spanish'), 'Spanish')
eq('USA → American', nationality('USA'), 'American')
eq('United Kingdom → British', nationality('United Kingdom'), 'British')
eq('English stays English', nationality('English'), 'English')

// must fail (no group): empty and junk
eq('null', nationality(null), '')
eq('empty', nationality(''), '')
eq('spaces', nationality('   '), '')
eq('dash', nationality('—'), '')

// unsure: compound nationality is kept whole, not split into one of its parts
eq('Austrian-American kept', nationality('Austrian-American'), 'Austrian-American')
eq('French-born Monégasque kept whole, title-cased', nationality('french-born monégasque'), 'French-Born Monégasque')
eq('unknown country left as written', nationality('Ruritanian'), 'Ruritanian')

console.log(fails ? `\n${fails} failed` : '\nall passed')
process.exit(fails ? 1 : 0)
