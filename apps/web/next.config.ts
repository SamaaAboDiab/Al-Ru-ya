import type { NextConfig } from 'next';

const apiUrl = process.env.API_URL ?? 'http://localhost:4000';
const isDev = process.env.NODE_ENV !== 'production';

/** Video calls run in an iframe from the call provider; photos come from Vercel Blob. */
const VIDEO_HOSTS = 'https://8x8.vc https://*.8x8.vc https://meet.jit.si';
const BLOB_HOSTS = 'https://*.public.blob.vercel-storage.com';

const csp = [
  "default-src 'self'",
  // Next.js hydration needs inline scripts; the call provider's embed script is the only third-party script.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''} ${VIDEO_HOSTS}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${BLOB_HOSTS}`,
  "font-src 'self' data:",
  `connect-src 'self' ${VIDEO_HOSTS} wss://8x8.vc wss://*.8x8.vc wss://meet.jit.si${isDev ? ' ws://localhost:*' : ''}`,
  `frame-src ${VIDEO_HOSTS}`,
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // Nobody may put the app in a frame: it holds private family data.
  "frame-ancestors 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  // Sign-in, reset and invite links carry a secret in the URL: never send it to another site.
  { key: 'Referrer-Policy', value: 'same-origin' },
  {
    key: 'Permissions-Policy',
    value: `camera=(self "https://8x8.vc" "https://meet.jit.si"), microphone=(self "https://8x8.vc" "https://meet.jit.si"), display-capture=(self "https://8x8.vc" "https://meet.jit.si"), geolocation=(), payment=(), usb=()`,
  },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

const nextConfig: NextConfig = {
  transpilePackages: ['@ruya/shared'],
  poweredByHeader: false,
  experimental: {
    agentUpgrade: false,
  },
  // Hides the floating "N" dev-tools button; it only exists in `next dev` anyway.
  devIndicators: false,
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Pages that hold a one-time secret in the URL must never be cached or kept in history.
      {
        source: '/:segment(auth|reset-password|invite)/:path*',
        headers: [{ key: 'Cache-Control', value: 'no-store' }],
      },
    ];
  },
  // The browser talks to /api on the same origin, so the session cookie stays first-party.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
};

export default nextConfig;
