// Vercel Serverless Function: /api/square-checkout
// Requires Environment Variables in Vercel:
//   SQUARE_ACCESS_TOKEN  (Production Access Token from developer.squareup.com)
//   SQUARE_LOCATION_ID   (Your Square Location ID)

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const token = process.env.SQUARE_ACCESS_TOKEN;
  const locationId = process.env.SQUARE_LOCATION_ID;
  if (!token || !locationId) {
    return res.status(503).json({
      error: 'SQUARE_ACCESS_TOKEN or SQUARE_LOCATION_ID is not configured in Vercel Environment Variables yet.'
    });
  }

  try {
    const rawBody = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { itemName, amountCents, customerEmail, refId, redirectUrl } = rawBody;
    const origin = req.headers.origin || `https://${req.headers.host}`;
    const baseUrl = process.env.SQUARE_ENV === 'sandbox'
      ? 'https://connect.squareupsandbox.com'
      : 'https://connect.squareup.com';

    const payload = {
      idempotency_key: `${refId || 'fe'}-${Date.now()}`,
      quick_pay: {
        name: itemName || 'Fire Exotics Reservation',
        price_money: {
          amount: Number(amountCents || 50000),
          currency: 'USD'
        },
        location_id: locationId
      },
      checkout_options: {
        redirect_url: redirectUrl || `${origin}/?paid=${encodeURIComponent(refId || 'ok')}`,
        ask_for_shipping_address: false
      },
      pre_populated_data: customerEmail ? { buyer_email: customerEmail } : undefined
    };

    const sqRes = await fetch(`${baseUrl}/v2/online-checkout/payment-links`, {
      method: 'POST',
      headers: {
        'Square-Version': '2024-11-20',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await sqRes.json();
    if (!sqRes.ok || !data.payment_link?.url) {
      const msg = data.errors?.[0]?.detail || 'Square API error';
      return res.status(sqRes.status || 400).json({ error: msg });
    }

    return res.status(200).json({
      url: data.payment_link.url,
      orderId: data.payment_link.order_id
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Square server error' });
  }
}
