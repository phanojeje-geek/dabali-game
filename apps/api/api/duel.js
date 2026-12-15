// Vercel Serverless Function: /api/duel
// Mode Duel 1v1 en Ligne Live (WhatsApp) — Sécurisé OWASP (rate-limit, playerToken timing-safe, anti-triche, RLS)

import crypto from 'node:crypto';
import {
  setCorsHeaders,
  checkRateLimit,
  parseJsonBody,
  safeEqual,
  sanitizeText
} from './_lib/security.js';
import { supabaseFetch } from './_lib/supabase.js';

const CODE_REGEX = /^DAB-[A-Z0-9]{4}$/;
const ALLOWED_ATTACK_KINDS = new Set(['ice', 'crate']);
const FORFEIT_TIMEOUT_MS = 18_000;
const MAX_SCORE_CEILING = 250_000;

// Fallback mémoire pour tests locaux ou si Supabase est indisponible
const localDuels = new Map();

function generateCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(4);
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `DAB-${suffix}`;
}

function generateToken() {
  return crypto.randomBytes(20).toString('hex');
}

function generateSeed() {
  return crypto.randomInt(100_000, 999_999_999);
}

function normalizeCode(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (/^[A-Z0-9]{4}$/.test(cleaned)) return `DAB-${cleaned}`;
  return CODE_REGEX.test(cleaned) ? cleaned : '';
}

function toPublicDuel(row, role = null) {
  if (!row) return null;
  const nowMs = Date.now();
  const startedMs = row.started_at ? Date.parse(row.started_at) : null;
  const durationSec = Number(row.duration_sec) || 90;
  const remainingSec = startedMs
    ? Math.max(0, Math.ceil((startedMs + durationSec * 1000 - nowMs) / 1000))
    : durationSec;
  const countdownMs = startedMs ? Math.max(0, startedMs - nowMs) : 0;

  return {
    code: row.code,
    seed: row.seed,
    durationSec,
    status: row.status,
    hostName: row.host_name,
    hostScore: Number(row.host_score) || 0,
    hostComboMax: Number(row.host_combo_max) || 0,
    hostFinished: Boolean(row.host_finished),
    guestName: row.guest_name || null,
    guestScore: Number(row.guest_score) || 0,
    guestComboMax: Number(row.guest_combo_max) || 0,
    guestFinished: Boolean(row.guest_finished),
    startedAt: row.started_at || null,
    finishedAt: row.finished_at || null,
    winner: row.winner || null,
    rematchCode: row.rematch_code || null,
    countdownMs,
    remainingSec,
    serverNow: new Date(nowMs).toISOString(),
    role
  };
}

function resolveWinner(row) {
  const h = Number(row.host_score) || 0;
  const g = Number(row.guest_score) || 0;
  if (h > g) return 'host';
  if (g > h) return 'guest';
  return 'draw';
}

async function fetchDuelByCode(code) {
  const sb = await supabaseFetch(`duels?code=eq.${encodeURIComponent(code)}&limit=1`, {
    preferServiceRole: true
  });
  if (sb.ok && Array.isArray(sb.data)) {
    return { row: sb.data[0] || null, source: 'supabase' };
  }
  return { row: localDuels.get(code) || null, source: 'local' };
}

async function insertDuel(record) {
  const sb = await supabaseFetch('duels', {
    method: 'POST',
    preferServiceRole: true,
    prefer: 'return=representation',
    body: record
  });
  if (sb.ok && Array.isArray(sb.data) && sb.data[0]) {
    return { row: sb.data[0], source: 'supabase' };
  }
  const localRow = { id: crypto.randomUUID(), ...record, created_at: new Date().toISOString() };
  localDuels.set(record.code, localRow);
  if (localDuels.size > 500) {
    const firstKey = localDuels.keys().next().value;
    if (firstKey) localDuels.delete(firstKey);
  }
  return { row: localRow, source: 'local' };
}

async function patchDuel(code, patch, source = 'supabase') {
  if (source === 'supabase') {
    const sb = await supabaseFetch(`duels?code=eq.${encodeURIComponent(code)}`, {
      method: 'PATCH',
      preferServiceRole: true,
      prefer: 'return=representation',
      body: patch
    });
    if (sb.ok && Array.isArray(sb.data) && sb.data[0]) {
      return { row: sb.data[0], source: 'supabase' };
    }
  }
  const existing = localDuels.get(code);
  if (!existing) return { row: null, source: 'local' };
  const updated = { ...existing, ...patch };
  localDuels.set(code, updated);
  return { row: updated, source: 'local' };
}

function authenticatePlayer(row, playerToken) {
  if (!row || typeof playerToken !== 'string' || !playerToken) return null;
  if (row.host_token && safeEqual(row.host_token, playerToken)) return 'host';
  if (row.guest_token && safeEqual(row.guest_token, playerToken)) return 'guest';
  return null;
}

function sanitizeScore(rawScore, currentScore) {
  const parsed = parseInt(rawScore, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return currentScore;
  const clamped = Math.min(MAX_SCORE_CEILING, parsed);
  // Anti-triche : un joueur ne peut pas reculer son score ni sauter de +25 000 pts en un seul tick
  const maxStep = Math.max(currentScore, 0) + 25_000;
  return Math.max(currentScore, Math.min(clamped, maxStep));
}

export default async function handler(req, res) {
  setCorsHeaders(req, res, 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // GET /api/duel?code=DAB-XXXX : aperçu public d'une salle (aucun token exposé)
  if (req.method === 'GET') {
    const rl = checkRateLimit(req, 'duel-get', 60, 60_000);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      return res.status(429).json({ error: 'Trop de requêtes. Patiente quelques secondes.' });
    }
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const code = normalizeCode(url.searchParams.get('code') || '');
    if (!code) {
      return res.status(400).json({ error: 'Code de duel invalide (format attendu : DAB-XXXX).' });
    }
    const { row } = await fetchDuelByCode(code);
    if (!row) {
      return res.status(404).json({ error: 'Salle de duel introuvable ou expirée.' });
    }
    return res.status(200).json({ duel: toPublicDuel(row) });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Méthode non autorisée.' });
  }

  const body = parseJsonBody(req);
  if (!body || typeof body.action !== 'string') {
    return res.status(400).json({ error: 'Action manquante.' });
  }

  const action = body.action.trim().toLowerCase();

  // 1. CREATE : créer une nouvelle salle 1v1 Live
  if (action === 'create') {
    const rl = checkRateLimit(req, 'duel-create', 15, 60_000);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      return res.status(429).json({ error: 'Trop de duels créés. Patiente un instant.' });
    }

    const hostName = sanitizeText(body.playerName || 'Chef Hôte', 24) || 'Chef Hôte';
    const durationSec = Math.min(120, Math.max(45, parseInt(body.durationSec, 10) || 90));
    const code = generateCode();
    const hostToken = generateToken();
    const seed = generateSeed();
    const nowIso = new Date().toISOString();
    const expiresIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const { row } = await insertDuel({
      code,
      seed,
      duration_sec: durationSec,
      status: 'waiting',
      host_name: hostName,
      host_token: hostToken,
      host_score: 0,
      host_combo_max: 0,
      host_finished: false,
      host_last_seen: nowIso,
      host_pending_attacks: [],
      guest_name: null,
      guest_token: null,
      guest_score: 0,
      guest_combo_max: 0,
      guest_finished: false,
      guest_last_seen: null,
      guest_pending_attacks: [],
      started_at: null,
      finished_at: null,
      winner: null,
      rematch_code: null,
      expires_at: expiresIso
    });

    return res.status(201).json({
      success: true,
      playerToken: hostToken,
      role: 'host',
      shareUrl: `https://game.dabaligame.fun/?duel=${encodeURIComponent(code)}`,
      duel: toPublicDuel(row, 'host')
    });
  }

  // 2. JOIN : rejoindre une salle par son code DAB-XXXX
  if (action === 'join') {
    const rl = checkRateLimit(req, 'duel-join', 25, 60_000);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      return res.status(429).json({ error: 'Trop de tentatives. Patiente un instant.' });
    }

    const code = normalizeCode(body.code || '');
    if (!code) {
      return res.status(400).json({ error: 'Code de duel invalide (ex. DAB-4829).' });
    }
    const { row, source } = await fetchDuelByCode(code);
    if (!row) {
      return res.status(404).json({ error: 'Ce duel est introuvable ou a expiré.' });
    }
    if (row.status !== 'waiting' || row.guest_token) {
      return res.status(409).json({ error: 'Ce duel est déjà complet ou terminé.' });
    }

    const guestName = sanitizeText(body.playerName || 'Challenger', 24) || 'Challenger';
    const guestToken = generateToken();
    const nowMs = Date.now();
    const startAtIso = new Date(nowMs + 3500).toISOString(); // Décompte 3-2-1 synchronisé !

    const { row: updated } = await patchDuel(code, {
      guest_name: guestName,
      guest_token: guestToken,
      guest_last_seen: new Date(nowMs).toISOString(),
      status: 'playing',
      started_at: startAtIso
    }, source);

    return res.status(200).json({
      success: true,
      playerToken: guestToken,
      role: 'guest',
      duel: toPublicDuel(updated, 'guest')
    });
  }

  // Actions authentifiées par playerToken : sync, finish, rematch, cancel
  const code = normalizeCode(body.code || '');
  const playerToken = typeof body.playerToken === 'string' ? body.playerToken.trim() : '';
  if (!code || !playerToken) {
    return res.status(400).json({ error: 'Code ou jeton de joueur manquant.' });
  }

  const { row, source } = await fetchDuelByCode(code);
  if (!row) {
    return res.status(404).json({ error: 'Salle de duel introuvable.' });
  }

  const role = authenticatePlayer(row, playerToken);
  if (!role) {
    return res.status(403).json({ error: 'Accès refusé à cette salle de duel.' });
  }

  // 3. SYNC : synchronisation temps réel (toutes les 1,5s) + échange de malus PvP !
  if (action === 'sync') {
    const rl = checkRateLimit(req, 'duel-sync', 120, 60_000);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      return res.status(429).json({ error: 'Synchronisation trop rapide.' });
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const isHost = role === 'host';

    const curScore = isHost ? (Number(row.host_score) || 0) : (Number(row.guest_score) || 0);
    const nextScore = sanitizeScore(body.score, curScore);
    const curCombo = isHost ? (Number(row.host_combo_max) || 0) : (Number(row.guest_combo_max) || 0);
    const nextCombo = Math.max(curCombo, Math.min(25, parseInt(body.comboMax, 10) || 0));

    // Malus reçu par ce joueur (à consommer une seule fois)
    const incomingAttacks = Array.isArray(isHost ? row.host_pending_attacks : row.guest_pending_attacks)
      ? [...(isHost ? row.host_pending_attacks : row.guest_pending_attacks)]
      : [];

    // Malus envoyé par ce joueur vers l'adversaire (sur Combo x3 / Super-Combo)
    const oppAttacks = Array.isArray(isHost ? row.guest_pending_attacks : row.host_pending_attacks)
      ? [...(isHost ? row.guest_pending_attacks : row.host_pending_attacks)]
      : [];
    if (body.attack && typeof body.attack === 'object' && row.status === 'playing') {
      const kind = ALLOWED_ATTACK_KINDS.has(body.attack.kind) ? body.attack.kind : null;
      const count = Math.min(2, Math.max(1, parseInt(body.attack.count, 10) || 1));
      if (kind && oppAttacks.length < 6) {
        oppAttacks.push({ kind, count, from: isHost ? row.host_name : (row.guest_name || 'Adversaire'), at: nowMs });
      }
    }

    const patch = isHost
      ? {
          host_score: nextScore,
          host_combo_max: nextCombo,
          host_last_seen: nowIso,
          host_pending_attacks: [],
          guest_pending_attacks: oppAttacks
        }
      : {
          guest_score: nextScore,
          guest_combo_max: nextCombo,
          guest_last_seen: nowIso,
          guest_pending_attacks: [],
          host_pending_attacks: oppAttacks
        };

    // Détection automatique de fin de chrono ou forfait adversaire (> 18s sans nouvelles)
    let opponentForfeit = false;
    if (row.status === 'playing' && row.started_at) {
      const startedMs = Date.parse(row.started_at);
      const durationMs = (Number(row.duration_sec) || 90) * 1000;
      const oppLastSeenRaw = isHost ? row.guest_last_seen : row.host_last_seen;
      const oppLastSeenMs = oppLastSeenRaw ? Date.parse(oppLastSeenRaw) : startedMs;
      if (nowMs > startedMs + 8000 && (nowMs - oppLastSeenMs) > FORFEIT_TIMEOUT_MS) {
        opponentForfeit = true;
        patch.status = 'finished';
        patch.finished_at = nowIso;
        patch.winner = role;
      } else if (nowMs > startedMs + durationMs + 5000) {
        patch.status = 'finished';
        patch.finished_at = nowIso;
        patch.winner = resolveWinner({ ...row, ...patch });
      }
    }

    const { row: updated } = await patchDuel(code, patch, source);
    return res.status(200).json({
      success: true,
      incomingAttacks,
      opponentForfeit,
      duel: toPublicDuel(updated, role)
    });
  }

  // 4. FINISH : enregistrer le score final et proclamer le gagnant
  if (action === 'finish') {
    const isHost = role === 'host';
    const curScore = isHost ? (Number(row.host_score) || 0) : (Number(row.guest_score) || 0);
    const finalScore = sanitizeScore(body.score, curScore);
    const curCombo = isHost ? (Number(row.host_combo_max) || 0) : (Number(row.guest_combo_max) || 0);
    const finalCombo = Math.max(curCombo, Math.min(25, parseInt(body.comboMax, 10) || 0));
    const nowIso = new Date().toISOString();

    const patch = isHost
      ? { host_score: finalScore, host_combo_max: finalCombo, host_finished: true, host_last_seen: nowIso }
      : { guest_score: finalScore, guest_combo_max: finalCombo, guest_finished: true, guest_last_seen: nowIso };

    const merged = { ...row, ...patch };
    const startedMs = merged.started_at ? Date.parse(merged.started_at) : 0;
    const expired = startedMs > 0 && Date.now() > startedMs + (Number(merged.duration_sec) || 90) * 1000 + 3000;
    if ((merged.host_finished && merged.guest_finished) || expired) {
      patch.status = 'finished';
      patch.finished_at = nowIso;
      patch.winner = resolveWinner(merged);
    }

    const { row: updated } = await patchDuel(code, patch, source);
    return res.status(200).json({
      success: true,
      duel: toPublicDuel(updated, role)
    });
  }

  // 5. REMATCH : créer une revanche liée à la salle terminée
  if (action === 'rematch') {
    if (row.rematch_code) {
      return res.status(200).json({
        success: true,
        rematchCode: row.rematch_code,
        shareUrl: `https://game.dabaligame.fun/?duel=${encodeURIComponent(row.rematch_code)}`
      });
    }
    const newCode = generateCode();
    const newHostToken = generateToken();
    const hostName = role === 'host' ? row.host_name : (row.guest_name || 'Challenger');
    const nowIso = new Date().toISOString();

    const { row: newDuel } = await insertDuel({
      code: newCode,
      seed: generateSeed(),
      duration_sec: Number(row.duration_sec) || 90,
      status: 'waiting',
      host_name: hostName,
      host_token: newHostToken,
      host_score: 0,
      host_combo_max: 0,
      host_finished: false,
      host_last_seen: nowIso,
      host_pending_attacks: [],
      guest_name: null,
      guest_token: null,
      guest_score: 0,
      guest_combo_max: 0,
      guest_finished: false,
      guest_last_seen: null,
      guest_pending_attacks: [],
      started_at: null,
      finished_at: null,
      winner: null,
      rematch_code: null,
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    });

    await patchDuel(code, { rematch_code: newCode }, source);
    return res.status(201).json({
      success: true,
      rematchCode: newCode,
      playerToken: newHostToken,
      role: 'host',
      shareUrl: `https://game.dabaligame.fun/?duel=${encodeURIComponent(newCode)}`,
      duel: toPublicDuel(newDuel, 'host')
    });
  }

  // 6. CANCEL : annuler une salle en attente
  if (action === 'cancel') {
    if (row.status === 'waiting' && role === 'host') {
      const { row: updated } = await patchDuel(code, { status: 'cancelled' }, source);
      return res.status(200).json({ success: true, duel: toPublicDuel(updated, role) });
    }
    return res.status(200).json({ success: true, duel: toPublicDuel(row, role) });
  }

  return res.status(400).json({ error: `Action inconnue : ${action}` });
}
