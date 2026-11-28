module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const email = String(body.email || '').trim().toLowerCase();
    const source = String(body.source || 'website').slice(0, 64);

    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid email is required' });
    }

    console.log('[SUBSCRIBER]', { email, source });

    // 1. Save to Supabase if configured
    if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY) {
      await fetch(`${process.env.SUPABASE_URL}/rest/v1/subscribers`, {
        method: 'POST',
        headers: {
          apikey: process.env.SUPABASE_SERVICE_KEY,
          Authorization: `Bearer ${process.env.SUPABASE_SERVICE_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify({ email, source })
      });
    }

    // 2. Add to Resend Audience & send welcome DRIFT15 email if configured
    if (process.env.RESEND_API_KEY) {
      if (process.env.RESEND_AUDIENCE_ID) {
        await fetch(`https://api.resend.com/audiences/${process.env.RESEND_AUDIENCE_ID}/contacts`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ email, unsubscribed: false })
        }).catch(() => {});
      }

      await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: process.env.ORDER_FROM_EMAIL || 'Soothe & Drift <hello@sootheanddrift.com>',
          to: [email],
          subject: 'Welcome to Soothe & Drift — Your 15% Off Code: DRIFT15',
          html: `
            <div style="font-family: Arial, sans-serif; background:#02050b; color:#f6ebd0; padding:32px; border-radius:16px;">
              <h1 style="color:#e5c07b; margin-top:0;">Welcome to Soothe &amp; Drift&trade;</h1>
              <p style="color:#d1d5db; line-height:1.6;">Enjoy <strong>15% OFF</strong> your first Self-Heating Steam Eye Mask order with code <strong style="color:#e5c07b;">DRIFT15</strong>.</p>
              <a href="https://soothe-and-drift.vercel.app/shop.html" style="display:inline-block; margin-top:16px; padding:12px 24px; background:#e5c07b; color:#02050b; font-weight:bold; text-decoration:none; border-radius:999px;">Shop 15-Pack Now</a>
            </div>
          `
        })
      }).catch(() => {});
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
