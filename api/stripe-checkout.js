// Vercel Serverless Function: /api/stripe-checkout
// Requires Environment Variable in Vercel: STRIPE_SECRET_KEY

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    return res.status(503).json({
      error: 'STRIPE_SECRET_KEY is not configured in Vercel Environment Variables yet.'
    });
  }

  try {
    const {
      itemName,
      amountCents,
      customerEmail,
      refId,
      mode = 'payment', // 'payment' | 'subscription'
      successUrl,
      cancelUrl
    } = req.body || {};

    const origin = req.headers.origin || `https://${req.headers.host}`;
    const params = new URLSearchParams();
    params.append('mode', mode);
    params.append('success_url', successUrl || `${origin}/?paid=${encodeURIComponent(refId || 'ok')}`);
    params.append('cancel_url', cancelUrl || `${origin}/?canceled=1`);
    if (customerEmail) params.append('customer_email', customerEmail);
    if (refId) params.append('client_reference_id', refId);

    // Enable Card, Klarna, Affirm for one-time payments (Apple Pay works automatically with Card)
    if (mode === 'payment') {
      params.append('payment_method_types[0]', 'card');
      params.append('payment_method_types[1]', 'klarna');
      params.append('payment_method_types[2]', 'affirm');
    } else {
      params.append('payment_method_types[0]', 'card');
    }

    params.append('line_items[0][price_data][currency]', 'usd');
    params.append('line_items[0][price_data][unit_amount]', String(amountCents || 50000));
    params.append('line_items[0][price_data][product_data][name]', itemName || 'Fire Exotics Reservation');
    if (mode === 'subscription') {
      params.append('line_items[0][price_data][recurring][interval]', 'month');
    }
    params.append('line_items[0][quantity]', '1');

    const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: params.toString()
    });

    const data = await stripeRes.json();
    if (!stripeRes.ok) {
      return res.status(stripeRes.status).json({ error: data.error?.message || 'Stripe error' });
    }

    return res.status(200).json({ url: data.url, sessionId: data.id });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}
