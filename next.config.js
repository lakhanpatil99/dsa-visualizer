/** @type {import('next').NextConfig} */
const nextConfig = {
  // Support static export only when explicitly requested
  ...(process.env.STATIC_EXPORT === 'true' ? { output: 'export', trailingSlash: true } : {}),
  images: {
    unoptimized: true
  },
  experimental: {
    outputFileTracingIncludes: {
      '/api/system-design-notes/download': ['./private-assets/**/*'],
      '/api/certificates/download/[id]': ['./public/brand/algomania-logo.png'],
      '/api/webinars/certificate/claim': ['./public/brand/algomania-logo.png'],
    },
  },
  reactStrictMode: true
};

module.exports = nextConfig;
