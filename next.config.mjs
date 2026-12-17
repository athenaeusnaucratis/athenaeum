import { buildCsp } from './lib/csp.mjs'

// Enforced: the browser blocks what the policy does not allow (lib/csp.mjs).
// The Supabase host comes from the URL this build uses, so a dev build may
// reach the dev database and nothing else.
const csp = buildCsp(process.env.NEXT_PUBLIC_SUPABASE_URL)

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  // The scan tools use the camera on this site; nothing else is allowed.
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()' },
  { key: 'Content-Security-Policy', value: csp },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['10.0.0.105'],
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
};

export default nextConfig;
