-- ============================================================================
-- DABALI GAME v7.0 — MIGRATION SÉCURITÉ & PERFORMANCE SUPABASE
-- 100% additive & idempotente — ZÉRO impact négatif sur le panneau Admin existant
-- À exécuter dans Supabase > SQL Editor (Projet : kreuuysqpbihdshlwafx)
-- ============================================================================

-- 1. DÉDUPLICATION SERVEUR DES CODES PROMO (anti-abus par session_id)
CREATE TABLE IF NOT EXISTS public.promo_redemptions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    promo_id UUID NOT NULL REFERENCES public.promo_codes(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL,
    redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (promo_id, session_id)
);

ALTER TABLE public.promo_redemptions ENABLE ROW LEVEL SECURITY;

-- Aucune policy publique (accès strictement via SUPABASE_SERVICE_ROLE_KEY côté API Vercel)
CREATE INDEX IF NOT EXISTS idx_promo_redemptions_promo ON public.promo_redemptions(promo_id);
CREATE INDEX IF NOT EXISTS idx_promo_redemptions_session ON public.promo_redemptions(session_id);

-- 2. INDEX PERFORMANCE SUR LES SESSIONS JOUEURS & VOTES
CREATE INDEX IF NOT EXISTS idx_player_sessions_player_name ON public.player_sessions(player_name);
CREATE INDEX IF NOT EXISTS idx_player_sessions_platform ON public.player_sessions(platform);
CREATE INDEX IF NOT EXISTS idx_poll_votes_poll_option ON public.poll_votes(poll_id, option_index);

-- 3. VUE AGRÉGÉE DES VOTES DE SONDAGES (évite de charger des milliers de lignes brutes)
CREATE OR REPLACE VIEW public.poll_vote_counts AS
SELECT
    poll_id,
    option_index,
    COUNT(*)::INTEGER AS vote_count
FROM public.poll_votes
GROUP BY poll_id, option_index;

-- Restreindre la vue à service_role / postgres (l'API Vercel sert les résultats agrégés)
REVOKE ALL ON public.poll_vote_counts FROM anon, authenticated;

-- 4. FONCTION RPC ATOMIQUE POUR INCRÉMENTER UN CODE PROMO SANS RACE CONDITION
CREATE OR REPLACE FUNCTION public.increment_promo_uses(p_promo_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    new_count INTEGER;
BEGIN
    UPDATE public.promo_codes
    SET current_uses = current_uses + 1
    WHERE id = p_promo_id
      AND enabled = true
      AND current_uses < max_uses
      AND (expires_at IS NULL OR expires_at > NOW())
    RETURNING current_uses INTO new_count;

    RETURN COALESCE(new_count, -1);
END;
$$;

REVOKE ALL ON FUNCTION public.increment_promo_uses(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_promo_uses(UUID) TO service_role;
