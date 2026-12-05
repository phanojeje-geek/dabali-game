// Vercel Serverless Function: /api/auth
// Authentification RBAC sécurisée côté serveur (Super-Admin & Éditeur via cookie HttpOnly signé)

import {
  setCorsHeaders,
  checkRateLimit,
  getAdminSecret,
  getEditorSecret,
  resolveRoleForPassword,
  createSessionToken,
  setSessionCookie,
  clearSessionCookie,
  getAuthSession,
  parseJsonBody
} from './_lib/security.js';

export default async function handler(req, res) {
  setCorsHeaders(req, res, 'GET, POST, DELETE, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // GET: Vérifie si une session admin ou éditeur est active et renvoie le rôle exact
  if (req.method === 'GET') {
    const auth = getAuthSession(req);
    return res.status(200).json({
      authenticated: auth.ok,
      role: auth.ok ? auth.role : null,
      serverConfigured: Boolean(getAdminSecret()),
      editorConfigured: Boolean(getEditorSecret())
    });
  }

  // POST: Connexion Admin ou Éditeur
  if (req.method === 'POST') {
    const rl = checkRateLimit(req, 'admin-login', 10, 5 * 60_000);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      return res.status(429).json({
        error: `Trop de tentatives. Réessayez dans ${rl.retryAfterSec}s.`
      });
    }

    if (!getAdminSecret()) {
      return res.status(503).json({
        error: 'Configuration serveur incomplète : définissez ADMIN_SECRET_KEY dans Vercel.'
      });
    }

    const body = parseJsonBody(req);
    const password = typeof body?.password === 'string' ? body.password.trim() : '';
    const role = resolveRoleForPassword(password);

    if (!role) {
      return res.status(401).json({ error: 'Clé d’accès invalide.' });
    }

    const token = createSessionToken(role);
    setSessionCookie(req, res, token);

    return res.status(200).json({
      success: true,
      authenticated: true,
      role,
      message: role === 'admin' ? 'Connexion Super-Admin réussie.' : 'Connexion Éditeur réussie.'
    });
  }

  // DELETE: Déconnexion
  if (req.method === 'DELETE') {
    clearSessionCookie(req, res);
    return res.status(200).json({ success: true, authenticated: false, role: null });
  }

  return res.status(405).json({ error: 'Méthode non autorisée' });
}
