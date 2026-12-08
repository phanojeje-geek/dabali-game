// Vercel Serverless Function: /api/polls
// Vrais sondages joueurs (création/gestion admin + vote public dédupliqué + résultats en %)

import {
  setCorsHeaders,
  checkRateLimit,
  requireRole,
  parseJsonBody,
  isValidUuid,
  isValidSafeId,
  sanitizeText
} from './_lib/security.js';
import { supabaseFetch } from './_lib/supabase.js';

let localPolls = [
  {
    id: 'poll-demo-1',
    question: 'Quel prochain quartier d’Abidjan veux-tu voir dans Dabali Game ?',
    options: ['Grand-Bassam Plage', 'Bingerville Jardin', 'Abobo Gare', 'Port-Bouët Phare'],
    target_platform: 'all',
    active: true,
    created_at: new Date().toISOString()
  }
];
let localVotes = [];

function aggregatePollsFromCounts(polls, countRows) {
  return polls.map(poll => {
    const opts = Array.isArray(poll.options) ? poll.options : [];
    const rows = countRows.filter(r => r.poll_id === poll.id);
    const totalVotes = rows.reduce((sum, r) => sum + (Number(r.vote_count) || 0), 0);
    const results = opts.map((label, idx) => {
      const hit = rows.find(r => Number(r.option_index) === idx);
      const count = hit ? (Number(hit.vote_count) || 0) : 0;
      const percent = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
      return { index: idx, label, count, percent };
    });
    return { ...poll, totalVotes, results };
  });
}

function aggregatePolls(polls, votes) {
  return polls.map(poll => {
    const opts = Array.isArray(poll.options) ? poll.options : [];
    const pollVotes = votes.filter(v => v.poll_id === poll.id);
    const totalVotes = pollVotes.length;
    const results = opts.map((label, idx) => {
      const count = pollVotes.filter(v => v.option_index === idx).length;
      const percent = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
      return { index: idx, label, count, percent };
    });
    return {
      ...poll,
      totalVotes,
      results
    };
  });
}

export default async function handler(req, res) {
  setCorsHeaders(req, res, 'GET, POST, PATCH, DELETE, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // GET: Si admin -> tous les sondages + votes; si public -> sondages actifs uniquement
  if (req.method === 'GET') {
    const isAdmin = requireRole(req, ['admin', 'editor']).ok;
    const query = isAdmin
      ? 'polls?select=*&order=created_at.desc&limit=50'
      : 'polls?active=eq.true&select=*&order=created_at.desc&limit=5';

    const [pollsRes, countsRes] = await Promise.all([
      supabaseFetch(query, { preferServiceRole: true }),
      supabaseFetch('poll_vote_counts?select=poll_id,option_index,vote_count&limit=1000', { preferServiceRole: true })
    ]);

    if (pollsRes.ok && Array.isArray(pollsRes.data)) {
      if (countsRes.ok && Array.isArray(countsRes.data)) {
        return res.status(200).json({
          source: 'supabase',
          polls: aggregatePollsFromCounts(pollsRes.data, countsRes.data)
        });
      }
      const votesRes = await supabaseFetch('poll_votes?select=poll_id,option_index&limit=5000', { preferServiceRole: true });
      const votes = votesRes.ok && Array.isArray(votesRes.data) ? votesRes.data : [];
      return res.status(200).json({
        source: 'supabase',
        polls: aggregatePolls(pollsRes.data, votes)
      });
    }

    const visiblePolls = isAdmin ? localPolls : localPolls.filter(p => p.active);
    return res.status(200).json({
      source: 'local',
      polls: aggregatePolls(visiblePolls, localVotes)
    });
  }

  // POST: action === 'vote' (Public) OU création sondage (Admin)
  if (req.method === 'POST') {
    const body = parseJsonBody(req);
    if (!body) return res.status(400).json({ error: 'Corps JSON manquant.' });

    // 1. Vote d'un joueur
    if (body.action === 'vote') {
      const rl = checkRateLimit(req, 'poll-vote', 20, 5 * 60_000);
      if (!rl.allowed) {
        return res.status(429).json({ error: 'Trop de votes rapides.' });
      }

      const pollId = body.pollId;
      const optionIndex = parseInt(body.optionIndex, 10);
      const sessionId = sanitizeText(body.sessionId || req.headers['x-session-id'] || '', 80);

      if (!pollId || (!isValidUuid(pollId) && !isValidSafeId(pollId))) {
        return res.status(400).json({ error: 'Sondage invalide.' });
      }
      if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 10) {
        return res.status(400).json({ error: 'Choix invalide.' });
      }
      if (sessionId.length < 4) {
        return res.status(400).json({ error: 'Session joueur requise.' });
      }

      if (isValidUuid(pollId)) {
        const sb = await supabaseFetch('poll_votes', {
          method: 'POST',
          preferServiceRole: true,
          prefer: 'return=representation',
          body: {
            poll_id: pollId,
            option_index: optionIndex,
            session_id: sessionId
          }
        });

        if (sb.ok) {
          return res.status(201).json({ success: true, saved: 'supabase' });
        }
        if (sb.status === 409) {
          return res.status(409).json({ error: 'Tu as déjà voté à ce sondage !' });
        }
      }

      if (localVotes.some(v => v.poll_id === pollId && v.session_id === sessionId)) {
        return res.status(409).json({ error: 'Tu as déjà voté à ce sondage !' });
      }
      localVotes.push({ poll_id: pollId, option_index: optionIndex, session_id: sessionId });
      return res.status(201).json({ success: true, saved: 'local' });
    }

    // 2. Création d'un sondage (ADMIN & ÉDITEUR)
    const auth = requireRole(req, ['admin', 'editor']);
    if (!auth.ok) {
      return res.status(auth.status).json({ error: auth.error });
    }

    const question = sanitizeText(body.question || '', 200);
    const options = Array.isArray(body.options)
      ? body.options.map(o => sanitizeText(String(o || ''), 80)).filter(Boolean).slice(0, 6)
      : [];
    const targetPlatform = ['all', 'pwa', 'apk'].includes(body.targetPlatform) ? body.targetPlatform : 'all';
    const active = body.active !== false;

    if (question.length < 5 || options.length < 2) {
      return res.status(400).json({ error: 'Une question et au moins 2 choix sont requis.' });
    }

    const sb = await supabaseFetch('polls', {
      method: 'POST',
      preferServiceRole: true,
      prefer: 'return=representation',
      body: {
        question,
        options,
        target_platform: targetPlatform,
        active
      }
    });

    if (sb.ok) {
      return res.status(201).json({ success: true, saved: 'supabase', poll: sb.data?.[0] });
    }

    const created = {
      id: `poll-${Date.now()}`,
      question,
      options,
      target_platform: targetPlatform,
      active,
      created_at: new Date().toISOString()
    };
    localPolls.unshift(created);
    return res.status(201).json({ success: true, saved: 'local', poll: created });
  }

  // PATCH: Activer/désactiver un sondage (ADMIN & ÉDITEUR)
  if (req.method === 'PATCH') {
    const auth = requireRole(req, ['admin', 'editor']);
    if (!auth.ok) return res.status(auth.status).json({ error: auth.error });

    const body = parseJsonBody(req);
    const id = body?.id;
    const active = Boolean(body?.active);

    if (!id || (!isValidUuid(id) && !isValidSafeId(id))) {
      return res.status(400).json({ error: 'ID sondage invalide.' });
    }

    if (isValidUuid(id)) {
      const sb = await supabaseFetch(`polls?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        preferServiceRole: true,
        body: { active }
      });
      if (sb.ok) return res.status(200).json({ success: true });
    }

    const p = localPolls.find(item => item.id === id);
    if (p) p.active = active;
    return res.status(200).json({ success: true });
  }

  // DELETE: Supprimer un sondage (SUPER-ADMIN UNIQUEMENT)
  if (req.method === 'DELETE') {
    const auth = requireRole(req, ['admin']);
    if (!auth.ok) return res.status(auth.status).json({ error: auth.error });

    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const id = url.searchParams.get('id');
    if (!id || (!isValidUuid(id) && !isValidSafeId(id))) {
      return res.status(400).json({ error: 'ID sondage invalide.' });
    }

    if (isValidUuid(id)) {
      const sb = await supabaseFetch(`polls?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        preferServiceRole: true
      });
      if (sb.ok) return res.status(200).json({ success: true, deleted: 'supabase' });
    }

    localPolls = localPolls.filter(p => p.id !== id);
    localVotes = localVotes.filter(v => v.poll_id !== id);
    return res.status(200).json({ success: true, deleted: 'local' });
  }

  return res.status(405).json({ error: 'Méthode non autorisée' });
}
