module.exports = async (req, res) => {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

  if (req.method === 'GET') {
    const adminKey = process.env.ADMIN_KEY;
    if (!adminKey || req.query.key !== adminKey) {
      return res.status(401).json({ error: 'Unauthorized — set ADMIN_KEY in Vercel Environment Variables.' });
    }

    if (!supabaseUrl || !supabaseKey) {
      return res.status(200).json({
        configured: false,
        logs: [],
        subscribers: [],
        message: 'Add SUPABASE_URL and SUPABASE_SERVICE_KEY in Vercel Environment Variables to store permanent logs.'
      });
    }

    try {
      const headers = {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`
      };
      const [logsRes, subsRes] = await Promise.all([
        fetch(`${supabaseUrl}/rest/v1/activity_logs?select=*&order=created_at.desc&limit=100`, { headers }),
        fetch(`${supabaseUrl}/rest/v1/subscribers?select=*&order=created_at.desc&limit=100`, { headers })
      ]);
      const logs = logsRes.ok ? await logsRes.json() : [];
      const subscribers = subsRes.ok ? await subsRes.json() : [];
      return res.status(200).json({ configured: true, logs, subscribers });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const record = {
      event: String(body.event || 'page_view').slice(0, 64),
      page: String(body.page || '/').slice(0, 200),
      visitor_id: String(body.visitorId || '').slice(0, 64),
      session_id: String(body.sessionId || '').slice(0, 64),
      device: String(body.device || 'desktop').slice(0, 24),
      country: req.headers['x-vercel-ip-country'] || 'US',
      city: req.headers['x-vercel-ip-city'] || '',
      details: body.details || {}
    };

    console.log('[ACTIVITY]', JSON.stringify(record));

    if (supabaseUrl && supabaseKey) {
      await fetch(`${supabaseUrl}/rest/v1/activity_logs`, {
        method: 'POST',
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal'
        },
        body: JSON.stringify(record)
      });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
};
