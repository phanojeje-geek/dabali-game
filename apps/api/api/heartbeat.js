// Vercel Serverless Function: /api/heartbeat
// Suivi temps réel + Historique persistant des joueurs dans Supabase (player_sessions)

import {
  setCorsHeaders,
  checkRateLimit,
  requireRole,
  parseJsonBody,
  sanitizeText
} from './_lib/security.js';
import { supabaseFetch } from './_lib/supabase.js';

const sessionsHistoryFallback = new Map();
const ONLINE_WINDOW_MS = 45 * 1000; // Temps réel : 45s (ping client toutes les 20s + signal leave immédiat)
const MAX_LOCAL_HISTORY = 250;

function trimLocalHistory() {
  if (sessionsHistoryFallback.size <= MAX_LOCAL_HISTORY) return;
  const sorted = Array.from(sessionsHistoryFallback.entries())
    .sort((a, b) => b[1].lastSeen - a[1].lastSeen)
    .slice(0, MAX_LOCAL_HISTORY);
  sessionsHistoryFallback.clear();
  for (const [k, v] of sorted) sessionsHistoryFallback.set(k, v);
}

function buildHeartbeatResponse(source, rawRows) {
  const now = Date.now();
  const history = rawRows.map(s => {
    const firstMs = new Date(s.first_seen || s.firstSeen || s.last_seen || s.lastSeen || now).getTime();
    const lastMs = new Date(s.last_seen || s.lastSeen || now).getTime();
    const safeFirst = Number.isFinite(firstMs) ? firstMs : now;
    const safeLast = Number.isFinite(lastMs) ? lastMs : now;
    const lastSeenSecondsAgo = Math.max(0, Math.round((now - safeLast) / 1000));
    const isOnline = (now - safeLast) <= ONLINE_WINDOW_MS;
    const durationMinutes = Math.max(1, Math.round(Math.abs(safeLast - safeFirst) / 60000));
    return {
      sessionId: s.session_id || s.sessionId || 'anon',
      playerName: s.player_name || s.playerName || 'Joueur',
      level: Number(s.level) || 1,
      platform: s.platform || 'pwa',
      firstSeen: new Date(safeFirst).toISOString(),
      lastSeen: new Date(safeLast).toISOString(),
      durationMinutes,
      activeMinutes: durationMinutes,
      lastSeenSecondsAgo,
      isOnline
    };
  });

  const sessions = history.filter(item => item.isOnline);
  const uniqueNames = new Set(
    history.map(h => (h.playerName || 'Joueur').trim().toLowerCase()).filter(Boolean)
  );

  return {
    source,
    onlineCount: sessions.length,
    sessions,
    totalHistoryCount: history.length,
    uniquePlayersCount: uniqueNames.size,
    history
  };
}

export default async function handler(req, res) {
  setCorsHeaders(req, res, 'GET, POST, OPTIONS');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // POST: Ping envoyé par le jeu (PWA / APK / Web)
  if (req.method === 'POST') {
    const rl = checkRateLimit(req, 'heartbeat', 30, 60_000);
    if (!rl.allowed) {
      return res.status(429).json({ error: 'Trop de heartbeats.' });
    }

    const body = parseJsonBody(req) || {};
    const sessionId = sanitizeText(body.sessionId || req.headers['x-session-id'] || '', 80)
      || `anon-${Math.random().toString(36).slice(2, 10)}`;
    const action = body.action === 'leave' ? 'leave' : 'ping';
    const rawName = sanitizeText(body.playerName || '', 40);
    const playerName = rawName || 'Joueur';
    const level = Math.min(500, Math.max(1, parseInt(body.level, 10) || 1));
    const platform = ['pwa', 'apk', 'web'].includes(body.platform) ? body.platform : 'pwa';

    // Si le joueur quitte le jeu (action === 'leave'), on recule last_seen juste hors de la fenêtre live
    // pour qu'il apparaisse immédiatement "Hors ligne" dans l'Admin tout en restant dans l'historique !
    const effectiveLastSeenMs = action === 'leave'
      ? (Date.now() - (ONLINE_WINDOW_MS + 15_000))
      : Date.now();
    const nowIso = new Date(effectiveLastSeenMs).toISOString();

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

    const existing = sessionsHistoryFallback.get(sessionId);
    sessionsHistoryFallback.set(sessionId, {
      sessionId,
      playerName: rawName || existing?.playerName || 'Joueur',
      level,
      platform,
      firstSeen: existing ? existing.firstSeen : Math.min(Date.now(), effectiveLastSeenMs),
      lastSeen: effectiveLastSeenMs
    });
    trimLocalHistory();

    if (sb.ok) {
      return res.status(200).json({ success: true, action, persisted: 'supabase' });
    }

    return res.status(200).json({ success: true, action, persisted: 'local' });
  }

  // GET: Liste des joueurs actifs (< 3 min) + Historique complet persistant (Admin & Éditeur)
  if (req.method === 'GET') {
    const auth = requireRole(req, ['admin', 'editor']);
    if (!auth.ok) {
      return res.status(auth.status).json({ error: auth.error });
    }

    const sb = await supabaseFetch(
      'player_sessions?select=*&order=last_seen.desc&limit=250',
      { preferServiceRole: true }
    );

    if (sb.ok && Array.isArray(sb.data)) {
      return res.status(200).json(buildHeartbeatResponse('supabase', sb.data));
    }

    const localSorted = Array.from(sessionsHistoryFallback.values())
      .sort((a, b) => b.lastSeen - a.lastSeen);
    return res.status(200).json(buildHeartbeatResponse('local', localSorted));
  }

  return res.status(405).json({ error: 'Méthode non autorisée' });
}
