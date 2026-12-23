import crypto from 'node:crypto';

function safeEq(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function signToken(email, secret) {
  const payload = Buffer.from(
    JSON.stringify({ email, exp: Date.now() + 12 * 60 * 60 * 1000 }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const email = String((body && body.email) || '').trim().toLowerCase();
  const password = String((body && body.password) || '');

  const expectedEmail = (process.env.ADMIN_EMAIL || 'admin@inkstudio.demo').trim().toLowerCase();
  const expectedPass = process.env.ADMIN_PASS || 'admin123';
  const sessionSecret = (process.env.ADMIN_API_SECRET || '').trim();

  if (!sessionSecret) {
    return res.status(503).json({ ok: false, error: 'ADMIN_API_SECRET não configurado' });
  }
  if (!safeEq(email, expectedEmail) || !safeEq(password, expectedPass)) {
    return res.status(401).json({ ok: false, error: 'E-mail ou senha incorretos.' });
  }

  const token = signToken(expectedEmail, sessionSecret);
  return res.status(200).json({ ok: true, email: expectedEmail, token });
}
