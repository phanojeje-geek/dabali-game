// Vercel Serverless Function: /api/feedback
// Collecte publique (rate-limitée) + modération strictement authentifiée admin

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

let localFeedbacks = [];

export default async function handler(req, res) {
  setCorsHeaders(req, res, 'GET, POST, PATCH, DELETE, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // GET: Liste des avis (STRICTEMENT ADMIN)
  if (req.method === 'GET') {
    const auth = isAdminAuthenticated(req);
    if (!auth.ok) {
      return res.status(auth.status).json({ error: auth.error });
    }

    const sb = await supabaseFetch('feedbacks?select=*&order=created_at.desc&limit=200', {
      preferServiceRole: true
    });
    if (sb.ok && Array.isArray(sb.data)) {
      return res.status(200).json({ source: 'supabase', feedbacks: sb.data });
    }

    return res.status(200).json({ source: 'local', feedbacks: localFeedbacks });
  }

  // POST: Soumettre un avis joueur (Public + Rate Limit + Validation stricte)
  if (req.method === 'POST') {
    const rl = checkRateLimit(req, 'feedback-post', 5, 10 * 60_000);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      return res.status(429).json({ error: 'Trop d’avis envoyés. Patientez quelques minutes.' });
    }

    const body = parseJsonBody(req);
    if (!body) return res.status(400).json({ error: 'Corps de requête manquant.' });

    const playerName = sanitizeText(body.playerName || body.player_name || 'Joueur Anonyme', 50) || 'Joueur Anonyme';
    const rating = Math.min(5, Math.max(1, parseInt(body.rating, 10) || 5));
    const category = ['suggestion', 'bug', 'avis'].includes(body.category) ? body.category : 'avis';
    const message = sanitizeText(body.message || '', 1000);
    const level = Math.min(500, Math.max(1, parseInt(body.level, 10) || 1));
    const platform = ['pwa', 'apk', 'web'].includes(body.platform) ? body.platform : 'pwa';

    if (message.length < 2) {
      return res.status(400).json({ error: 'Le message doit contenir au moins 2 caractères.' });
    }

    const payload = {
      player_name: playerName,
      rating,
      category,
      message,
      level,
      platform,
      status: 'nouveau'
    };

    const sb = await supabaseFetch('feedbacks', {
      method: 'POST',
      preferServiceRole: true,
      prefer: 'return=representation',
      body: payload
    });

    if (sb.ok) {
      const created = Array.isArray(sb.data) ? sb.data[0] : payload;
      return res.status(201).json({ success: true, saved: 'supabase', feedback: created });
    }

    const localEntry = {
      id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      ...payload,
      created_at: new Date().toISOString()
    };
    localFeedbacks.unshift(localEntry);
    if (localFeedbacks.length > 200) localFeedbacks.pop();

    return res.status(201).json({ success: true, saved: 'local', feedback: localEntry });
  }

  // PATCH: Mettre à jour le statut d'un avis (STRICTEMENT ADMIN + Validation ID)
  if (req.method === 'PATCH') {
    const auth = isAdminAuthenticated(req);
    if (!auth.ok) {
      return res.status(auth.status).json({ error: auth.error });
    }

    const body = parseJsonBody(req);
    const id = body?.id;
    const status = ['nouveau', 'en_cours', 'traité'].includes(body?.status) ? body.status : 'traité';

    if (!id || (!isValidUuid(id) && !isValidSafeId(id))) {
      return res.status(400).json({ error: 'Identifiant d’avis invalide.' });
    }

    if (isValidUuid(id)) {
      const sb = await supabaseFetch(`feedbacks?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        preferServiceRole: true,
        prefer: 'return=representation',
        body: { status }
      });
      if (sb.ok) {
        return res.status(200).json({ success: true, updated: 'supabase', feedback: sb.data?.[0] || null });
      }
    }

    const fb = localFeedbacks.find(f => f.id === id);
    if (fb) {
      fb.status = status;
      return res.status(200).json({ success: true, updated: 'local', feedback: fb });
    }

    return res.status(404).json({ error: 'Avis non trouvé.' });
  }

  // DELETE: Supprimer un avis (STRICTEMENT ADMIN + Validation ID)
  if (req.method === 'DELETE') {
    const auth = isAdminAuthenticated(req);
    if (!auth.ok) {
      return res.status(auth.status).json({ error: auth.error });
    }

    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const id = url.searchParams.get('id');

    if (!id || (!isValidUuid(id) && !isValidSafeId(id))) {
      return res.status(400).json({ error: 'Identifiant d’avis invalide.' });
    }

    if (isValidUuid(id)) {
      const sb = await supabaseFetch(`feedbacks?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        preferServiceRole: true
      });
      if (sb.ok) {
        return res.status(200).json({ success: true, deleted: 'supabase' });
      }
    }

    localFeedbacks = localFeedbacks.filter(f => f.id !== id);
    return res.status(200).json({ success: true, deleted: 'local' });
  }

  return res.status(405).json({ error: 'Méthode non autorisée' });
}
