import crypto from 'node:crypto';

const ALLOWED_ORIGINS = new Set([
  'https://dabaligame.fun',
  'https://www.dabaligame.fun',
  'https://game.dabaligame.fun',
  'https://admin.dabaligame.fun',
  'https://api.dabaligame.fun',
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
  'http://dabaligame.localhost:3001',
  'http://game.localhost:3002',
  'http://admin.localhost:3003',
  'http://localhost:3001',
  'http://localhost:3002',
  'http://localhost:3003'
]);

const SESSION_COOKIE_NAME = 'dabali_admin_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 heures

const rateBuckets = new Map();

export function setCorsHeaders(req, res, methods = 'GET, POST, OPTIONS') {
  const origin = req.headers.origin;
  res.setHeader('Vary', 'Origin');
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  } else if (!origin) {
    res.setHeader('Access-Control-Allow-Origin', 'https://game.dabaligame.fun');
  }
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Key, X-Session-Id');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
}

export function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function checkRateLimit(req, bucketName, maxRequests = 30, windowMs = 60_000) {
  const ip = getClientIp(req);
  const key = `${bucketName}:${ip}`;
  const now = Date.now();
  const entry = rateBuckets.get(key);

  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    if (rateBuckets.size > 1000) {
      for (const [k, v] of rateBuckets.entries()) {
        if (now > v.resetAt) rateBuckets.delete(k);
      }
    }
    return { allowed: true, remaining: maxRequests - 1 };
  }

  entry.count += 1;
  if (entry.count > maxRequests) {
    return { allowed: false, remaining: 0, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true, remaining: maxRequests - entry.count };
}

export function getAdminSecret() {
  return process.env.ADMIN_SECRET_KEY || '';
}

export function getEditorSecret() {
  return process.env.EDITOR_SECRET_KEY || '';
}

function getSigningSecret() {
  return process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_SECRET_KEY || '';
}

export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length === 0 || b.length === 0) {
    return false;
  }
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function resolveRoleForPassword(password) {
  if (typeof password !== 'string' || !password.trim()) return null;
  const trimmed = password.trim();
  const adminSecret = getAdminSecret();
  if (adminSecret && safeEqual(trimmed, adminSecret)) return 'admin';
  const editorSecret = getEditorSecret();
  if (editorSecret && safeEqual(trimmed, editorSecret)) return 'editor';
  return null;
}

export function createSessionToken(role = 'admin') {
  const signingSecret = getSigningSecret();
  if (!signingSecret) return null;
  const safeRole = role === 'editor' ? 'editor' : 'admin';
  const payload = Buffer.from(JSON.stringify({
    role: safeRole,
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
    nonce: crypto.randomBytes(12).toString('hex')
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', signingSecret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token) {
  const signingSecret = getSigningSecret();
  if (!signingSecret || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', signingSecret).update(payload).digest('base64url');
  if (!safeEqual(sig, expectedSig)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if ((data.role === 'admin' || data.role === 'editor') && typeof data.exp === 'number' && Date.now() < data.exp) {
      return { role: data.role };
    }
    return null;
  } catch {
    return null;
  }
}

export function parseCookies(req) {
  const cookieHeader = req.headers.cookie;
  const cookies = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach(pair => {
    const idx = pair.indexOf('=');
    if (idx > 0) {
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      cookies[k] = decodeURIComponent(v);
    }
  });
  return cookies;
}

export function setSessionCookie(req, res, token) {
  const host = req.headers.host || '';
  const isLocal = host.includes('localhost') || host.startsWith('127.0.0.1');
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
  ];
  if (!isLocal) attrs.push('Secure');
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(req, res) {
  const host = req.headers.host || '';
  const isLocal = host.includes('localhost') || host.startsWith('127.0.0.1');
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    'Max-Age=0'
  ];
  if (!isLocal) attrs.push('Secure');
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function getAuthSession(req) {
  const adminSecret = getAdminSecret();
  if (!adminSecret) {
    return { ok: false, status: 503, role: null, error: 'ADMIN_SECRET_KEY non configurée sur le serveur Vercel.' };
  }

  // 1. Cookie HttpOnly signé (recommandé)
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE_NAME]) {
    const session = verifySessionToken(cookies[SESSION_COOKIE_NAME]);
    if (session) return { ok: true, role: session.role };
  }

  // 2. Fallback header Authorization / X-Admin-Key
  const headerKey = req.headers['x-admin-key'] || req.headers.authorization || '';
  const cleaned = typeof headerKey === 'string' ? headerKey.replace(/^Bearer\s+/i, '').trim() : '';
  const roleFromHeader = resolveRoleForPassword(cleaned);
  if (roleFromHeader) {
    return { ok: true, role: roleFromHeader };
  }

  return { ok: false, status: 401, role: null, error: 'Authentification requise.' };
}

// Vérification RBAC stricte : allowedRoles ex. ['admin'] ou ['admin', 'editor']
export function requireRole(req, allowedRoles = ['admin']) {
  const auth = getAuthSession(req);
  if (!auth.ok) return auth;
  if (!allowedRoles.includes(auth.role)) {
    return {
      ok: false,
      status: 403,
      role: auth.role,
      error: 'Accès refusé : cette action est réservée au Super-Admin.'
    };
  }
  return auth;
}

// Alias rétrocompatible (accepte admin uniquement par défaut pour sécurité maximale)
export function isAdminAuthenticated(req) {
  return requireRole(req, ['admin']);
}

export function parseJsonBody(req) {
  if (!req.body) return null;
  if (typeof req.body === 'object') return req.body;
  try {
    return JSON.parse(req.body);
  } catch {
    return null;
  }
}

export function isValidUuid(id) {
  return typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

export function isValidSafeId(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{2,80}$/.test(id);
}

export function sanitizeText(val, maxLen = 300) {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function isValidHttpsUrl(urlStr) {
  if (typeof urlStr !== 'string' || !urlStr.trim()) return false;
  try {
    const parsed = new URL(urlStr.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
