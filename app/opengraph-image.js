import { ImageResponse } from 'next/og'

// The site-wide share image (1200×630), drawn at build time. Book pages set
// their own cover as the share image instead.
export const alt = 'Athenaeum Deipnon — a personal cookbook library'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '0 96px',
          background: '#111009',
          color: '#efe6d2',
          fontFamily: 'serif',
        }}
      >
        <div style={{ fontSize: 28, letterSpacing: 8, textTransform: 'uppercase', color: '#b9a57a' }}>
          A personal cookbook library
        </div>
        <div style={{ fontSize: 104, marginTop: 24, lineHeight: 1.05 }}>Athenaeum Deipnon</div>
        <div style={{ width: 160, height: 2, background: '#b9a57a', marginTop: 40 }} />
        <div style={{ fontSize: 32, marginTop: 36, color: '#cfc4ad' }}>
          From a 1556 Athenaeus to today’s chef monographs
        </div>
      </div>
    ),
    size,
  )
}
