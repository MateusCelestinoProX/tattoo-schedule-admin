import crypto from 'node:crypto';

const MEDIA_BRIDGE_URL = 'https://tatuador-studio-pro-schedule.vercel.app/api/media';

function verifyToken(rawToken, secret) {
  if (!secret || !rawToken) return null;
  const parts = String(rawToken).trim().split('.');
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
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const sessionSecret = (process.env.ADMIN_API_SECRET || '').trim();
  const bridgeSecret = (process.env.TATTOO_BRIDGE_SECRET || '').trim();
  if (!sessionSecret || !bridgeSecret) {
    return res.status(503).json({ ok: false, error: 'Bridge de mídia não configurada.' });
  }

  const authHeader = String(req.headers.authorization || '');
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const queryToken = String((req.query && req.query.token) || '').trim();
  const session = verifyToken(bearerToken || queryToken, sessionSecret);
  if (!session) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }

  const pathname = String((req.query && req.query.pathname) || '').trim();
  if (!/^media\/[a-zA-Z0-9_-]{3,80}\/ref\.(jpg|png|webp|gif|mp4|mov|webm)$/.test(pathname)) {
    return res.status(400).json({ ok: false, error: 'pathname inválido' });
  }

  try {
    const upstream = await fetch(`${MEDIA_BRIDGE_URL}?pathname=${encodeURIComponent(pathname)}`, {
      method: 'GET',
      headers: { 'x-bridge-secret': bridgeSecret },
      signal: AbortSignal.timeout(15000),
    });
    if (!upstream.ok) {
      return res.status(upstream.status).end();
    }
    const ct = upstream.headers.get('content-type') || 'application/octet-stream';
    const cl = upstream.headers.get('content-length');
    res.setHeader('Content-Type', ct);
    if (cl) res.setHeader('Content-Length', cl);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.statusCode = 200;
    if (upstream.body && typeof upstream.body.getReader === 'function') {
      const reader = upstream.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) res.write(Buffer.from(value));
      }
      return res.end();
    }
    const arrBuf = await upstream.arrayBuffer();
    return res.end(Buffer.from(arrBuf));
  } catch (err) {
    console.error('[ADMIN_MEDIA_PROXY_ERR]', err && err.message ? err.message : 'unknown');
    return res.status(502).json({ ok: false, error: 'Falha ao carregar mídia.' });
  }
}
