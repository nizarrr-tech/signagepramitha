/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  images: {
    remotePatterns: [
      { protocol: 'http',  hostname: 'localhost' },
      { protocol: 'https', hostname: '**.railway.app' },
      { protocol: 'https', hostname: '**.vercel.app' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: '**.r2.dev' },
    ],
  },
  env: {
    NEXT_PUBLIC_API_URL:
      process.env.NEXT_PUBLIC_API_URL ||
      'https://signagepramitha-production.up.railway.app',
    NEXT_PUBLIC_WS_URL:
      process.env.NEXT_PUBLIC_WS_URL ||
      'https://signagepramitha-production.up.railway.app',
    NEXT_PUBLIC_DEFAULT_CLIENT:
      process.env.NEXT_PUBLIC_DEFAULT_CLIENT || 'PRAMITHA',
  },
  // No Content-Security-Policy header here — it was blocking Railway fetches.
  // Railway's backend sets its own security headers.
};

module.exports = nextConfig;
