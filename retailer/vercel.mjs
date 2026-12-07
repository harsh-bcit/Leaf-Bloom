const mandiUrl = process.env.MANDI_API_URL?.replace(/\/+$/, '');

if (!mandiUrl) {
  throw new Error('MANDI_API_URL is not configured.');
}

if (new URL(mandiUrl).protocol !== 'https:') {
  throw new Error('MANDI_API_URL must use HTTPS.');
}

export const config = {
  framework: null,
  installCommand: 'npm ci',
  buildCommand: 'npm run build',
  outputDirectory: 'dist',

  rewrites: [
    {
      source: '/api/gurgaon/catalog',
      destination: `${mandiUrl}/api/gurgaon/catalog`
    },
    {
      source: '/api/gurgaon/orders',
      destination: `${mandiUrl}/api/gurgaon/orders`
    },
    {
      source: '/retailer/:path*',
      destination: '/index.html'
    }
  ]
};