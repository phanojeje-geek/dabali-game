// Vercel Serverless Function: /api/auth
// Authentification administrateur sécurisée côté serveur (cookie HttpOnly signé HMAC-SHA256)

import {
  setCorsHeaders,
  checkRateLimit,
  getAdminSecret,
  safeEqual,
  createSessionToken,
  setSessionCookie,
  clearSessionCookie,
  isAdminAuthenticated,
  parseJsonBody
} from './_lib/security.js';

export default async function handler(req, res) {
  setCorsHeaders(req, res, 'GET, POST, DELETE, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // GET: Vérifie si la session admin est active
  if (req.method === 'GET') {
    const auth = isAdminAuthenticated(req);
    const configured = Boolean(getAdminSecret());
    return res.status(200).json({
      authenticated: auth.ok,
      serverConfigured: configured
    });
  }

  // POST: Connexion admin
  if (req.method === 'POST') {
    const rl = checkRateLimit(req, 'admin-login', 8, 5 * 60_000);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      return res.status(429).json({
        error: `Trop de tentatives. Réessayez dans ${rl.retryAfterSec}s.`
      });
    }

    const secret = getAdminSecret();
    if (!secret) {
      return res.status(503).json({
        error: 'Configuration serveur incomplète : définissez ADMIN_SECRET_KEY dans Vercel.'
      });
    }

    const body = parseJsonBody(req);
    const password = typeof body?.password === 'string' ? body.password.trim() : '';

    if (!password || !safeEqual(password, secret)) {
      return res.status(401).json({ error: 'Clé administrateur invalide.' });
    }

    const token = createSessionToken();
    setSessionCookie(req, res, token);

    return res.status(200).json({
      success: true,
      authenticated: true,
      message: 'Connexion sécurisée réussie.'
    });
  }

  // DELETE: Déconnexion admin
  if (req.method === 'DELETE') {
    clearSessionCookie(req, res);
    return res.status(200).json({ success: true, authenticated: false });
  }

  return res.status(405).json({ error: 'Méthode non autorisée' });
}
