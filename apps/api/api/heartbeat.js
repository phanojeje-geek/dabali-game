// Vercel Serverless Function: /api/heartbeat
// Suivi temps réel des joueurs persisté dans Supabase (sessions actives < 3 minutes)

import {
  setCorsHeaders,
  checkRateLimit,
  requireRole,
  parseJsonBody,
  sanitizeText
} from './_lib/security.js';
import { supabaseFetch } from './_lib/supabase.js';

const activeSessionsFallback = new Map();

function purgeLocalStale() {
  const cutoff = Date.now() - 3 * 60 * 1000;
  for (const [id, session] of activeSessionsFallback.entries()) {
    if (session.lastSeen < cutoff) activeSessionsFallback.delete(id);
  }
}

export default async function handler(req, res) {
  setCorsHeaders(req, res, 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // POST: Ping envoyé par le jeu (PWA / APK)
  if (req.method === 'POST') {
    const rl = checkRateLimit(req, 'heartbeat', 30, 60_000);
    if (!rl.allowed) {
      return res.status(429).json({ error: 'Trop de heartbeats.' });
    }

    const body = parseJsonBody(req) || {};
    const sessionId = sanitizeText(body.sessionId || req.headers['x-session-id'] || '', 80)
      || `anon-${Math.random().toString(36).slice(2, 10)}`;
    const playerName = sanitizeText(body.playerName || 'Joueur', 40) || 'Joueur';
    const level = Math.min(500, Math.max(1, parseInt(body.level, 10) || 1));
    const platform = ['pwa', 'apk', 'web'].includes(body.platform) ? body.platform : 'pwa';
    const nowIso = new Date().toISOString();

    const sb = await supabaseFetch('player_sessions?on_conflict=session_id', {
      method: 'POST',
      preferServiceRole: true,
      prefer: 'resolution=merge-duplicates',
      body: {
        session_id: sessionId,
        player_name: playerName,
        level,
        platform,
        last_seen: nowIso
      }
    });

    if (sb.ok) {
      return res.status(200).json({ success: true, persisted: 'supabase' });
    }

    purgeLocalStale();
    const existing = activeSessionsFallback.get(sessionId);
    activeSessionsFallback.set(sessionId, {
      sessionId,
      playerName,
      level,
      platform,
      firstSeen: existing ? existing.firstSeen : Date.now(),
      lastSeen: Date.now()
    });

    return res.status(200).json({ success: true, persisted: 'local' });
  }

  // GET: Liste réelle des joueurs actifs (Admin & Éditeur)
  if (req.method === 'GET') {
    const auth = requireRole(req, ['admin', 'editor']);
    if (!auth.ok) {
      return res.status(auth.status).json({ error: auth.error });
    }

    const cutoffIso = new Date(Date.now() - 3 * 60 * 1000).toISOString();
    const sb = await supabaseFetch(
      `player_sessions?last_seen=gte.${encodeURIComponent(cutoffIso)}&select=*&order=last_seen.desc&limit=100`,
      { preferServiceRole: true }
    );

    if (sb.ok && Array.isArray(sb.data)) {
      const now = Date.now();
      const sessions = sb.data.map(s => ({
        sessionId: s.session_id,
        playerName: s.player_name || 'Joueur',
        level: s.level || 1,
        platform: s.platform || 'pwa',
        activeMinutes: Math.max(1, Math.round((now - new Date(s.first_seen || s.last_seen).getTime()) / 60000)),
        lastSeenSecondsAgo: Math.max(0, Math.round((now - new Date(s.last_seen).getTime()) / 1000))
      }));
      return res.status(200).json({
        source: 'supabase',
        onlineCount: sessions.length,
        sessions
      });
    }

    purgeLocalStale();
    const now = Date.now();
    const sessions = Array.from(activeSessionsFallback.values()).map(s => ({
      sessionId: s.sessionId,
      playerName: s.playerName,
      level: s.level,
      platform: s.platform,
      activeMinutes: Math.max(1, Math.round((now - s.firstSeen) / 60000)),
      lastSeenSecondsAgo: Math.max(0, Math.round((now - s.lastSeen) / 1000))
    }));

    return res.status(200).json({
      source: 'local',
      onlineCount: sessions.length,
      sessions
    });
  }

  return res.status(405).json({ error: 'Méthode non autorisée' });
}
