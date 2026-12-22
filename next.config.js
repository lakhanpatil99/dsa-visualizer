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
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=()',
          },
        ],
      },
      {
        source: '/certificates/verify',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: "worker-src 'self' blob:;",
          },
        ],
      },
      {
        source: '/certificates/verify/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: "worker-src 'self' blob:;",
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
