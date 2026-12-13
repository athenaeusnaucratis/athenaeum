// Cases for lib/own-photo.mjs, written before it (2026-12-12). Run: node lib/own-photo.test.mjs
// isOwnPhoto(url): is this cover a photograph hosted on the site's own storage
// (our Cloudinary account or the Supabase `covers` bucket), not a catalogue image?
import { isOwnPhoto } from './own-photo.mjs'

let fails = 0
const eq = (name, got, want) => { const ok = got === want; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  got ${got} want ${want}`}`) }
const CLD = 'https://res.cloudinary.com/mqhcplej/image/upload/'
const SUPA = 'https://lnfjcyextzjjzvotfsle.supabase.co/storage/v1/object/public/'

// must pass
eq('cloudinary with version', isOwnPhoto(CLD + 'v1794635008/athenaeum/6a41/1_17946.jpg'), true)
eq('cloudinary with transformation', isOwnPhoto(CLD + 'w_420,q_auto,f_auto/v1/athenaeum/x/cover.jpg'), true)
eq('cloudinary, query string', isOwnPhoto(CLD + 'v1/athenaeum/x/0_1.jpg?_a=1'), true)
eq('cloudinary over http', isOwnPhoto('http://res.cloudinary.com/mqhcplej/image/upload/v1/athenaeum/x/0_1.jpg'), true)
eq('host in capitals', isOwnPhoto('https://RES.CLOUDINARY.COM/mqhcplej/image/upload/v1/athenaeum/x/0_1.jpg'), true)
eq('supabase covers, top level', isOwnPhoto(SUPA + 'covers/1635a9e6-4f1b-4346-806e-ea3cdfdd8e11.jpg'), true)
eq('supabase covers, book folder', isOwnPhoto(SUPA + 'covers/8abc0e0e/1_1779605609269.jpg'), true)

// must fail
eq('open library cover', isOwnPhoto('https://covers.openlibrary.org/b/id/12345-M.jpg'), false)
eq('google books', isOwnPhoto('https://books.google.com/books/content?id=abc&printsec=frontcover&img=1'), false)
eq('googleusercontent', isOwnPhoto('https://lh3.googleusercontent.com/abc'), false)
eq('amazon', isOwnPhoto('https://m.media-amazon.com/images/I/abc.jpg'), false)
eq('another cloudinary account', isOwnPhoto('https://res.cloudinary.com/othercloud/image/upload/v1/x.jpg'), false)
eq('cloudinary fetch of a remote image', isOwnPhoto('https://res.cloudinary.com/mqhcplej/image/fetch/https://covers.openlibrary.org/b/id/1-M.jpg'), false)
eq('lookalike cloudinary host', isOwnPhoto('https://res.cloudinary.com.evil.io/mqhcplej/image/upload/v1/x.jpg'), false)
eq('supabase, another bucket', isOwnPhoto(SUPA + 'avatars/x.jpg'), false)
eq('supabase REST, not storage', isOwnPhoto('https://lnfjcyextzjjzvotfsle.supabase.co/rest/v1/books'), false)
eq('lookalike supabase host', isOwnPhoto('https://lnfjcyextzjjzvotfsle.supabase.co.evil.io/storage/v1/object/public/covers/x.jpg'), false)
eq('another supabase project', isOwnPhoto('https://otherproject.supabase.co/storage/v1/object/public/covers/x.jpg'), false)
eq('null', isOwnPhoto(null), false)
eq('empty', isOwnPhoto(''), false)
eq('not a URL', isOwnPhoto('athenaeum/x/0_1'), false)
eq('data URL', isOwnPhoto('data:image/png;base64,AAAA'), false)

// unsure, printed only
console.log('unsure  supabase signed URL ->', isOwnPhoto('https://lnfjcyextzjjzvotfsle.supabase.co/storage/v1/object/sign/covers/x.jpg?token=t'))

console.log(fails ? `\n${fails} failed` : '\nall passed')
process.exit(fails ? 1 : 0)
