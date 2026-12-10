// Vercel Serverless Function: /api/geo
// Reads Vercel's built-in edge geolocation headers (100% accurate, zero rate limits)

export default function handler(req, res) {
  const country = req.headers['x-vercel-ip-country'] || '';
  const state = req.headers['x-vercel-ip-country-region'] || '';
  const cityRaw = req.headers['x-vercel-ip-city'] || '';
  const city = cityRaw ? decodeURIComponent(cityRaw) : '';

  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({
    country,
    state,
    city
  });
}
