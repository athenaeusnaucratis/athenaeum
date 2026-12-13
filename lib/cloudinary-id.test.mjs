// Cases for lib/cloudinary-id.mjs (written before it, 2026-12-12). Run: node lib/cloudinary-id.test.mjs publicId(url) -> Cloudinary public id or null.
import { publicId } from './cloudinary-id.mjs'
let fails = 0
const eq = (name, got, want) => { const ok = got === want; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`) }
const B = 'https://res.cloudinary.com/mqhcplej/image/upload/'

// must pass
eq('version + jpg', publicId(B + 'v1788486647/athenaeum/bae10fec/0_1788486647375.jpg'), 'athenaeum/bae10fec/0_1788486647375')
eq('one transform', publicId(B + 'c_crop,w_100,h_200/v123/athenaeum/x/cover.jpg'), 'athenaeum/x/cover')
eq('two transforms', publicId(B + 'w_400,q_auto/e_trim/v12/athenaeum/a/b.png'), 'athenaeum/a/b')
eq('transform, no version', publicId(B + 'w_420,q_auto,f_auto/athenaeum/a/b.jpg'), 'athenaeum/a/b')
eq('no version', publicId(B + 'athenaeum/a/b.jpg'), 'athenaeum/a/b')
eq('no extension', publicId(B + 'v1/athenaeum/a/b'), 'athenaeum/a/b')
eq('query string', publicId(B + 'v1/athenaeum/a/b.jpg?_a=x'), 'athenaeum/a/b')
eq('jpeg', publicId(B + 'v1/athenaeum/a/b.jpeg'), 'athenaeum/a/b')
eq('webp', publicId(B + 'v1/athenaeum/a/b.webp'), 'athenaeum/a/b')
eq('heic', publicId(B + 'v1/athenaeum/a/b.heic'), 'athenaeum/a/b')
eq('dot in folder kept', publicId(B + 'v1/athenaeum/a.b/c.jpg'), 'athenaeum/a.b/c')
eq('encoded space', publicId(B + 'v1/athenaeum/a/b%20c.jpg'), 'athenaeum/a/b c')
eq('http', publicId('http://res.cloudinary.com/mqhcplej/image/upload/v1/athenaeum/a/b.jpg'), 'athenaeum/a/b')
eq('bare storage path', publicId('athenaeum/a8210ae7/2_1779616099832'), 'athenaeum/a8210ae7/2_1779616099832')
eq('named transform t_', publicId(B + 't_thumb/v1/athenaeum/a/b.jpg'), 'athenaeum/a/b')

// near-misses: must keep
eq('folder v2 after version is kept', publicId(B + 'v1/athenaeum/v2/x.jpg'), 'athenaeum/v2/x')
eq('folder v2 with no version is kept', publicId(B + 'athenaeum/v2/x.jpg'), 'athenaeum/v2/x')
eq('file name with underscore kept', publicId(B + 'v1/athenaeum/a/0_17796.jpg'), 'athenaeum/a/0_17796')

// must fail -> null
eq('supabase storage', publicId('https://lnfjcyextzjjzvotfsle.supabase.co/storage/v1/object/public/covers/x.jpg'), null)
eq('open library', publicId('https://covers.openlibrary.org/b/isbn/9780000000000-L.jpg'), null)
eq('google books', publicId('https://books.google.com/books/content?id=abc&img=1'), null)
eq('empty', publicId(''), null)
eq('null', publicId(null), null)
eq('video', publicId('https://res.cloudinary.com/mqhcplej/video/upload/v1/athenaeum/a/b.mp4'), null)
eq('fetch type', publicId('https://res.cloudinary.com/mqhcplej/image/fetch/https://x.com/a.jpg'), null)
eq('other account', publicId('https://res.cloudinary.com/othercloud/image/upload/v1/athenaeum/a/b.jpg'), null)
eq('lookalike host', publicId('https://res.cloudinary.com.evil.io/mqhcplej/image/upload/v1/athenaeum/a/b.jpg'), null)
eq('bare path outside athenaeum', publicId('covers/x.jpg'), null)

// unsure, printed only
console.log('unsure  folder that looks like a transform:', JSON.stringify(publicId(B + 'a_b/x.jpg')))

console.log(fails ? `\n${fails} failed` : '\nall passed')
process.exit(fails ? 1 : 0)
