// Checks the body of /api/scan-detect before it is sent to Claude, so a mistake
// cannot send an oversized image. The scan page sends a JPEG of at most 1200 px
// on its long side (app/components/ScanTool.js), normally a few hundred KB.
// Cases: lib/scan-image.test.mjs

// 2,000,000 base64 characters is about 1.5 MB of image.
export const MAX_BASE64_CHARS = 2_000_000
// The scan page resizes to 2400 px before it downsizes again for detection.
export const MAX_SIDE = 2400

const JPEG_PREFIX = /^data:image\/jpe?g;base64,/
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/

function side(v) {
  const n = typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v
  return Number.isInteger(n) && n > 0 && n <= MAX_SIDE ? n : null
}

export function checkScanImage(body) {
  const { image, width, height } = body ?? {}
  if (typeof image !== 'string' || !image) return { error: 'No image provided' }
  if (image.startsWith('data:') && !JPEG_PREFIX.test(image)) return { error: 'The image must be a JPEG' }
  const base64 = image.replace(JPEG_PREFIX, '')
  if (base64.length > MAX_BASE64_CHARS) return { error: 'The image is too large' }
  if (!BASE64.test(base64)) return { error: 'The image is not valid base64' }
  const w = side(width), h = side(height)
  if (!w || !h) return { error: `Width and height must be whole numbers from 1 to ${MAX_SIDE}` }
  return { base64, width: w, height: h }
}
