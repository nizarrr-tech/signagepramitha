/** @type {import('next').NextConfig} */
const RAILWAY_URL = 'https://signagepramitha-production.up.railway.app';

const nextConfig = {
  reactStrictMode: false,
  images: {
    remotePatterns: [
      { protocol: 'http',  hostname: 'localhost' },
      { protocol: 'https', hostname: '**.railway.app' },
      { protocol: 'https', hostname: '**.vercel.app' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
    ],
  },
  env: {
    NEXT_PUBLIC_API_URL:        process.env.NEXT_PUBLIC_API_URL        || RAILWAY_URL,
    NEXT_PUBLIC_WS_URL:         process.env.NEXT_PUBLIC_WS_URL         || RAILWAY_URL,
    NEXT_PUBLIC_DEFAULT_CLIENT: process.env.NEXT_PUBLIC_DEFAULT_CLIENT || 'PRAMITHA',
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              `connect-src 'self' ${RAILWAY_URL} wss://signagepramitha-production.up.railway.app https://*.railway.app wss://*.railway.app`,
              "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob: https:",
              "font-src 'self' data:",
              "frame-ancestors 'none'",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
