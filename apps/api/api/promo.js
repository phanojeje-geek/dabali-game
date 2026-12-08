// Vercel Serverless Function: /api/promo
// Gestion des codes promo dynamiques (Admin CRUD + validation/activation joueur PWA & APK)

import {
  setCorsHeaders,
  checkRateLimit,
  isAdminAuthenticated,
  parseJsonBody,
  isValidUuid,
  isValidSafeId,
  sanitizeText
} from './_lib/security.js';
import { supabaseFetch } from './_lib/supabase.js';

let localPromos = [
  {
    id: 'promo-welcome',
    code: 'DABALI2026',
    reward_type: 'boosters',
    reward_value: 2,
    message: 'Cadeau du Chef ! +2 Bombes, +2 Foudres et +2 Mélanges offerts !',
    max_uses: 1000,
    current_uses: 0,
    expires_at: null,
    enabled: true,
    created_at: new Date().toISOString()
  }
];

export default async function handler(req, res) {
  setCorsHeaders(req, res, 'GET, POST, DELETE, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // GET: Liste des codes promo (ADMIN UNIQUEMENT)
  if (req.method === 'GET') {
    const auth = isAdminAuthenticated(req);
    if (!auth.ok) return res.status(auth.status).json({ error: auth.error });

    const sb = await supabaseFetch('promo_codes?select=*&order=created_at.desc&limit=100', {
      preferServiceRole: true
    });
    if (sb.ok && Array.isArray(sb.data)) {
      return res.status(200).json({ source: 'supabase', promos: sb.data });
    }

    return res.status(200).json({ source: 'local', promos: localPromos });
  }

  // POST: action === 'redeem' (Joueur public) OU création/édition (Admin)
  if (req.method === 'POST') {
    const body = parseJsonBody(req);
    if (!body) return res.status(400).json({ error: 'Corps JSON manquant.' });

    // 1. Validation d'un code promo par un joueur
    if (body.action === 'redeem') {
      const rl = checkRateLimit(req, 'promo-redeem', 10, 5 * 60_000);
      if (!rl.allowed) {
        return res.status(429).json({ error: 'Trop de tentatives. Réessayez dans quelques minutes.' });
      }

      const code = sanitizeText(body.code || '', 32).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      const sessionId = sanitizeText(body.sessionId || req.headers['x-session-id'] || '', 80);
      if (code.length < 3) {
        return res.status(400).json({ error: 'Code promo invalide.' });
      }

      // Chercher dans Supabase d'abord
      const sb = await supabaseFetch(`promo_codes?code=eq.${encodeURIComponent(code)}&select=*&limit=1`, {
        preferServiceRole: true
      });

      let promo = sb.ok && Array.isArray(sb.data) ? sb.data[0] : null;
      let fromSupabase = Boolean(promo);

      if (!promo) {
        promo = localPromos.find(p => p.code === code) || null;
      }

      if (!promo || !promo.enabled) {
        return res.status(404).json({ error: 'Code promo inconnu ou désactivé.' });
      }
      if (promo.expires_at && new Date(promo.expires_at).getTime() < Date.now()) {
        return res.status(410).json({ error: 'Ce code promo a expiré.' });
      }
      if (promo.current_uses >= promo.max_uses) {
        return res.status(410).json({ error: 'Ce code promo a atteint sa limite d’utilisation.' });
      }

      if (fromSupabase) {
        // Déduplication serveur par session_id (table promo_redemptions issue de migration 003, fallback gracieux si non appliquée)
        if (sessionId && sessionId.length >= 4) {
          const dupCheck = await supabaseFetch(
            `promo_redemptions?promo_id=eq.${encodeURIComponent(promo.id)}&session_id=eq.${encodeURIComponent(sessionId)}&select=id&limit=1`,
            { preferServiceRole: true }
          );
          if (dupCheck.ok && Array.isArray(dupCheck.data) && dupCheck.data.length > 0) {
            return res.status(409).json({ error: 'Tu as déjà utilisé ce code promo !' });
          }
          await supabaseFetch('promo_redemptions', {
            method: 'POST',
            preferServiceRole: true,
            body: { promo_id: promo.id, session_id: sessionId }
          });
        }
        // Incrément atomique via RPC 003 (fallback PATCH si la fonction SQL n'est pas encore créée)
        const rpcRes = await supabaseFetch('rpc/increment_promo_uses', {
          method: 'POST',
          preferServiceRole: true,
          body: { p_promo_id: promo.id }
        });
        if (!rpcRes.ok) {
          await supabaseFetch(`promo_codes?id=eq.${encodeURIComponent(promo.id)}`, {
            method: 'PATCH',
            preferServiceRole: true,
            body: { current_uses: (promo.current_uses || 0) + 1 }
          });
        } else if (rpcRes.data === -1) {
          return res.status(410).json({ error: 'Ce code promo a atteint sa limite d’utilisation.' });
        }
      } else {
        promo.current_uses = (promo.current_uses || 0) + 1;
      }

      return res.status(200).json({
        success: true,
        reward: {
          code: promo.code,
          type: promo.reward_type,
          value: promo.reward_value,
          message: promo.message
        }
      });
    }

    // 2. Création d'un code promo (ADMIN UNIQUEMENT)
    const auth = isAdminAuthenticated(req);
    if (!auth.ok) return res.status(auth.status).json({ error: auth.error });

    const code = sanitizeText(body.code || '', 32).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const rewardType = ['boosters', 'super_combo', 'unlock_level', 'extra_moves'].includes(body.rewardType || body.reward_type)
      ? (body.rewardType || body.reward_type)
      : 'boosters';
    const rewardValue = Math.min(50, Math.max(1, parseInt(body.rewardValue || body.reward_value, 10) || 2));
    const message = sanitizeText(body.message || 'Bonus Dabali débloqué !', 200);
    const maxUses = Math.min(100000, Math.max(1, parseInt(body.maxUses || body.max_uses, 10) || 100));
    const expiresAt = body.expiresAt || body.expires_at ? new Date(body.expiresAt || body.expires_at).toISOString() : null;
    const enabled = body.enabled !== false;

    if (code.length < 3) {
      return res.status(400).json({ error: 'Le code doit contenir au moins 3 caractères (A-Z, 0-9).' });
    }

    const sb = await supabaseFetch('promo_codes?on_conflict=code', {
      method: 'POST',
      preferServiceRole: true,
      prefer: 'resolution=merge-duplicates,return=representation',
      body: {
        code,
        reward_type: rewardType,
        reward_value: rewardValue,
        message,
        max_uses: maxUses,
        expires_at: expiresAt,
        enabled
      }
    });

    if (sb.ok) {
      return res.status(201).json({ success: true, saved: 'supabase', promo: sb.data?.[0] });
    }

    const entry = {
      id: `promo-${Date.now()}`,
      code,
      reward_type: rewardType,
      reward_value: rewardValue,
      message,
      max_uses: maxUses,
      current_uses: 0,
      expires_at: expiresAt,
      enabled,
      created_at: new Date().toISOString()
    };
    localPromos = localPromos.filter(p => p.code !== code);
    localPromos.unshift(entry);
    return res.status(201).json({ success: true, saved: 'local', promo: entry });
  }

  // DELETE: Supprimer un code promo (ADMIN)
  if (req.method === 'DELETE') {
    const auth = isAdminAuthenticated(req);
    if (!auth.ok) return res.status(auth.status).json({ error: auth.error });

    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const id = url.searchParams.get('id');
    if (!id || (!isValidUuid(id) && !isValidSafeId(id))) {
      return res.status(400).json({ error: 'ID code promo invalide.' });
    }

    if (isValidUuid(id)) {
      const sb = await supabaseFetch(`promo_codes?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        preferServiceRole: true
      });
      if (sb.ok) return res.status(200).json({ success: true, deleted: 'supabase' });
    }

    localPromos = localPromos.filter(p => p.id !== id);
    return res.status(200).json({ success: true, deleted: 'local' });
  }

  return res.status(405).json({ error: 'Méthode non autorisée' });
}
