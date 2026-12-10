// Vercel Serverless Function: /api/claude
// Requires Environment Variable in Vercel: ANTHROPIC_API_KEY

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: 'ANTHROPIC_API_KEY is not configured in Vercel Environment Variables yet.'
    });
  }

  try {
    const rawBody = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { mode = 'concierge', messages = [], context = {} } = rawBody;
    const cleanMessages = (Array.isArray(messages) ? messages : [])
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim() && !m.content.startsWith('⚠️'))
      .slice(-10);

    const pupsSummary = Array.isArray(context.pups)
      ? context.pups.map((p) => `- ${p.name} (${p.sex} ${p.breed}, ${p.color}, $${p.price}, Status: ${p.status}, Go-home: ${p.goHomeDisplay})`).join('\n')
      : '';

    const systemPrompt = mode === 'admin_copilot'
      ? `You are the Fire Exotics Day-to-Day Kennel Operations & Analytics Copilot for the owner in Winston-Salem, NC (fireexotic.com).
You help the owner run day-to-day operations: summarizing business analytics, drafting engaging puppy bios, writing friendly replies to customer comments/DMs, planning stud/litter schedules, and optimizing pricing or delivery logistics.
Current Kennel Snapshot:
${pupsSummary}
Analytics Snapshot: ${JSON.stringify(context.analyticsSummary || {})}
Be concise, practical, and action-oriented.`
      : `You are the 24/7 Fire Exotics Concierge on fireexotic.com (Winston-Salem, North Carolina).
Tagline: "Pure Breeds, Pure Joy."
Key Kennel Facts:
- Breeds: Micro & Nano Bullies, Toy & Miniature Poodles, Fluffy French Bulldogs, Dobermans.
- Deposit: $500 non-refundable deposit locks any puppy (applied toward total purchase price).
- Stud Service: TANTRUM (Visual Fluffy Isabella & Tan French Bulldog, DNA: atat dd Bb coco EMe L1L4, $1,000 stud fee, $500 lock-in).
- Payments: Card / Apple Pay / Financing, Zelle, Cash App, Venmo, and Cash (preferred for remaining balance at pickup).
- Delivery: Winston-Salem, NC pickup ($0), regional halfway meetup, ground courier, or nationwide in-cabin Flight Nanny.
- Live FaceTime calls available before placing a deposit. 14 days complimentary hold after ready-to-go-home date.
- Puppies go home at 8+ weeks with age-appropriate shots, deworming, and a signed Puppy Purchase Agreement.
Current Live Inventory:
${pupsSummary}
Answer customer questions and comments warmly, accurately, and concisely. Always encourage booking a live FaceTime call or clicking "Reserve ($500)" when they are ready.`;

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5',
        max_tokens: 1024,
        system: systemPrompt,
        messages: cleanMessages
      })
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ error: data.error?.message || 'Anthropic API error' });
    }

    const reply = (data.content || [])
      .filter((c) => c && c.type === 'text' && c.text)
      .map((c) => c.text)
      .join('\n')
      .trim();

    if (!reply) {
      return res.status(500).json({ error: `Empty response from model (${data.model || 'unknown'}): ${JSON.stringify(data).slice(0, 180)}` });
    }
    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}
