module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const adminKey = process.env.ADMIN_KEY;
  const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
  if (!adminKey || body.key !== adminKey) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  if (!process.env.RESEND_API_KEY || !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
    return res.status(503).json({
      error: 'Configure RESEND_API_KEY, SUPABASE_URL, and SUPABASE_SERVICE_KEY in Vercel to send broadcast notifications.'
    });
  }

  const subject = String(body.subject || '').trim();
  const message = String(body.message || '').trim();
  if (!subject || !message) {
    return res.status(400).json({ error: 'Subject and message are required' });
  }

  try {
    const subsRes = await fetch(`${process.env.SUPABASE_URL}/rest/v1/subscribers?select=email`, {
      headers: {
        apikey: process.env.SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_KEY}`
      }
    });
    const subs = subsRes.ok ? await subsRes.json() : [];
    const emails = [...new Set(subs.map((s) => s.email).filter(Boolean))];

    let sent = 0;
    for (const email of emails) {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: process.env.ORDER_FROM_EMAIL || 'Soothe & Drift <hello@sootheanddrift.com>',
          to: [email],
          subject,
          html: `
            <div style="font-family: Arial, sans-serif; background:#02050b; color:#f6ebd0; padding:32px; border-radius:16px;">
              <h2 style="color:#e5c07b; margin-top:0;">Soothe &amp; Drift&trade;</h2>
              <p style="color:#d1d5db; line-height:1.7; white-space:pre-line;">${message}</p>
              <a href="https://soothe-and-drift.vercel.app/shop.html" style="display:inline-block; margin-top:16px; padding:12px 24px; background:#e5c07b; color:#02050b; font-weight:bold; text-decoration:none; border-radius:999px;">Shop Steam Eye Mask</a>
            </div>
          `
        })
      });
      if (r.ok) sent++;
    }

    return res.status(200).json({ ok: true, sent, total: emails.length });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
