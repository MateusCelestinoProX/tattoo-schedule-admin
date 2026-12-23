import crypto from 'node:crypto';

const BRIDGE_URL = 'https://tatuador-studio-pro-schedule.vercel.app/api/lead';

function verifyToken(authHeader, secret) {
  if (!secret || !authHeader || !authHeader.startsWith('Bearer ')) return null;
  const raw = authHeader.slice(7).trim();
  const parts = raw.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  const a = Buffer.from(sigB64, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const sessionSecret = (process.env.ADMIN_API_SECRET || '').trim();
  const bridgeSecret = (process.env.TATTOO_BRIDGE_SECRET || '').trim();

  if (!sessionSecret || !bridgeSecret) {
    return res.status(503).json({ ok: false, error: 'Bridge de briefings não configurada.' });
  }

  const session = verifyToken(String(req.headers.authorization || ''), sessionSecret);
  if (!session) {
    return res.status(401).json({ ok: false, error: 'Sessão expirada. Faça login novamente.' });
  }

  try {
    if (req.method === 'GET') {
      const upstream = await fetch(BRIDGE_URL, {
        method: 'GET',
        headers: { 'x-bridge-secret': bridgeSecret },
        signal: AbortSignal.timeout(12000),
      });
      const text = await upstream.text();
      res.status(upstream.status).setHeader('Content-Type', 'application/json');
      return res.send(text);
    }

    if (req.method === 'PATCH') {
      let body = req.body;
      if (typeof body === 'string') {
        try { body = JSON.parse(body); } catch { body = {}; }
      }
      const upstream = await fetch(BRIDGE_URL, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-bridge-secret': bridgeSecret,
        },
        body: JSON.stringify(body || {}),
        signal: AbortSignal.timeout(12000),
      });
      const text = await upstream.text();
      res.status(upstream.status).setHeader('Content-Type', 'application/json');
      return res.send(text);
    }

    if (req.method === 'DELETE') {
      const subId = String((req.query && req.query.submissionId) || '').trim();
      const upstream = await fetch(`${BRIDGE_URL}?submissionId=${encodeURIComponent(subId)}`, {
        method: 'DELETE',
        headers: { 'x-bridge-secret': bridgeSecret },
        signal: AbortSignal.timeout(12000),
      });
      const text = await upstream.text();
      res.status(upstream.status).setHeader('Content-Type', 'application/json');
      return res.send(text);
    }

    res.setHeader('Allow', 'GET, PATCH, DELETE');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    console.error('[ADMIN_BRIEFINGS_PROXY_ERR]', err && err.message ? err.message : 'unknown');
    return res.status(502).json({ ok: false, error: 'Falha ao consultar briefings.' });
  }
}
