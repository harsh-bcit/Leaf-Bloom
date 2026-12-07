const retailerUrl =
  process.env.EXPO_PUBLIC_RETAILER_URL?.replace(/\/+$/, '');

if (!retailerUrl) {
  throw new Error('EXPO_PUBLIC_RETAILER_URL is not configured.');
}

if (new URL(retailerUrl).protocol !== 'https:') {
  throw new Error('Retailer URL must use HTTPS.');
}

export const config = {
  framework: null,
  installCommand: 'npm install',
  buildCommand: 'npm run build',
  outputDirectory: 'dist',

  regions: ['bom1'],

  rewrites: [
    {
      source: '/live',
      destination: '/index.html'
    },
    {
      source: '/admin',
      destination: '/index.html'
    }
  ],

  functions: {
    'api/**/*.mjs': {
      maxDuration: 180
    }
  },

  redirects: [
    {
      source: '/retailer/:path*',
      destination: `${retailerUrl}/retailer/:path*`,
      permanent: false
    }
  ]
};