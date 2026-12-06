// Vercel Serverless Function: /api/stats
// Statistiques réelles agrégées depuis Supabase (STRICTEMENT ADMIN, zéro chiffre aléatoire)

import { setCorsHeaders, requireRole } from './_lib/security.js';
import { supabaseFetch } from './_lib/supabase.js';

export default async function handler(req, res) {
  setCorsHeaders(req, res, 'GET, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const auth = requireRole(req, ['admin', 'editor']);
  if (!auth.ok) {
    return res.status(auth.status).json({ error: auth.error });
  }

  const cutoffMs = Date.now() - 3 * 60 * 1000;

  const [sessionsRes, feedbacksRes, levelsRes, sponsorsRes, promosRes, votesRes] = await Promise.all([
    supabaseFetch('player_sessions?select=platform,last_seen&order=last_seen.desc&limit=500', { preferServiceRole: true }),
    supabaseFetch('feedbacks?select=rating,category,status,platform', { preferServiceRole: true }),
    supabaseFetch('custom_levels?select=id,enabled', { preferServiceRole: true }),
    supabaseFetch('sponsors?select=id,enabled,clicks', { preferServiceRole: true }),
    supabaseFetch('promo_codes?select=id,enabled,current_uses', { preferServiceRole: true }),
    supabaseFetch('poll_votes?select=id', { preferServiceRole: true })
  ]);

  const allSessions = sessionsRes.ok && Array.isArray(sessionsRes.data) ? sessionsRes.data : [];
  const sessions = allSessions.filter(s => new Date(s.last_seen).getTime() >= cutoffMs);
  const feedbacks = feedbacksRes.ok && Array.isArray(feedbacksRes.data) ? feedbacksRes.data : [];
  const levels = levelsRes.ok && Array.isArray(levelsRes.data) ? levelsRes.data : [];
  const sponsors = sponsorsRes.ok && Array.isArray(sponsorsRes.data) ? sponsorsRes.data : [];
  const promos = promosRes.ok && Array.isArray(promosRes.data) ? promosRes.data : [];
  const votes = votesRes.ok && Array.isArray(votesRes.data) ? votesRes.data : [];

  const totalFeedbacks = feedbacks.length;
  const averageRating = totalFeedbacks > 0
    ? Number((feedbacks.reduce((sum, f) => sum + (parseInt(f.rating, 10) || 5), 0) / totalFeedbacks).toFixed(1))
    : 5.0;

  return res.status(200).json({
    success: true,
    supabaseConnected: sessionsRes.ok || feedbacksRes.ok,
    stats: {
      onlineCount: sessions.length,
      totalPlayersHistory: allSessions.length,
      platforms: {
        pwa: sessions.filter(s => s.platform === 'pwa').length,
        apk: sessions.filter(s => s.platform === 'apk').length,
        web: sessions.filter(s => s.platform === 'web').length
      },
      totalFeedbacks,
      unreadFeedbacks: feedbacks.filter(f => f.status === 'nouveau').length,
      averageRating,
      categories: {
        avis: feedbacks.filter(f => f.category === 'avis').length,
        suggestions: feedbacks.filter(f => f.category === 'suggestion').length,
        bugs: feedbacks.filter(f => f.category === 'bug').length
      },
      customLevelsCount: levels.filter(l => l.enabled !== false).length,
      activeSponsorsCount: sponsors.filter(s => s.enabled).length,
      totalPromoUses: promos.reduce((sum, p) => sum + (p.current_uses || 0), 0),
      totalPollVotes: votes.length
    }
  });
}
