-- ============================================================================
-- DABALI GAME v3 — MIGRATION SUPABASE COMPLÈTE & POLITIQUES RLS SÉCURISÉES
-- Projet : kreuuysqpbihdshlwafx
-- À exécuter dans Supabase > SQL Editor
-- ============================================================================

-- 1. CONFIGURATION GLOBALE & ANNONCES POP-UP
CREATE TABLE IF NOT EXISTS public.game_settings (
    id TEXT PRIMARY KEY DEFAULT 'global',
    version TEXT NOT NULL DEFAULT '3.0.0',
    announcement JSONB NOT NULL DEFAULT '{
        "enabled": true,
        "badge": "Événement",
        "title": "Bienvenue sur Dabali Game !",
        "text": "Nouveau tournoi du Garbaman ouvert à Abidjan !",
        "target": "all",
        "asPopup": false
    }'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. NIVEAUX PERSONNALISÉS (CRÉATION NO-CODE DEPUIS L'ADMIN)
CREATE TABLE IF NOT EXISTS public.custom_levels (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    level_number INTEGER NOT NULL UNIQUE CHECK (level_number >= 1 AND level_number <= 500),
    name TEXT NOT NULL,
    commune TEXT NOT NULL DEFAULT 'Abidjan',
    landmark TEXT NOT NULL DEFAULT '',
    moves INTEGER NOT NULL DEFAULT 25 CHECK (moves >= 5 AND moves <= 99),
    time_limit INTEGER NOT NULL DEFAULT 90 CHECK (time_limit >= 30 AND time_limit <= 600),
    goals JSONB NOT NULL DEFAULT '{}'::jsonb,
    obstacles TEXT NOT NULL DEFAULT 'none',
    obstacles_grid JSONB NOT NULL DEFAULT '[]'::jsonb,
    enabled BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. PARTENAIRES & SPONSORS PUBLICITAIRES
CREATE TABLE IF NOT EXISTS public.sponsors (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    partner TEXT NOT NULL,
    text TEXT NOT NULL,
    code TEXT DEFAULT '',
    link TEXT NOT NULL,
    banner_url TEXT DEFAULT '',
    frequency INTEGER NOT NULL DEFAULT 3 CHECK (frequency >= 1 AND frequency <= 20),
    target_platform TEXT NOT NULL DEFAULT 'all' CHECK (target_platform IN ('all', 'pwa', 'apk')),
    enabled BOOLEAN NOT NULL DEFAULT true,
    clicks INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. CODES PROMO DYNAMIQUES
CREATE TABLE IF NOT EXISTS public.promo_codes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    reward_type TEXT NOT NULL DEFAULT 'boosters' CHECK (reward_type IN ('boosters', 'super_combo', 'unlock_level', 'extra_moves')),
    reward_value INTEGER NOT NULL DEFAULT 2 CHECK (reward_value >= 1 AND reward_value <= 50),
    message TEXT NOT NULL DEFAULT 'Bonus Dabali débloqué !',
    max_uses INTEGER NOT NULL DEFAULT 100 CHECK (max_uses >= 1),
    current_uses INTEGER NOT NULL DEFAULT 0 CHECK (current_uses >= 0),
    expires_at TIMESTAMPTZ NULL,
    enabled BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. AVIS, SUGGESTIONS & BUGS JOUEURS
CREATE TABLE IF NOT EXISTS public.feedbacks (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    player_name TEXT NOT NULL DEFAULT 'Joueur Anonyme',
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    category TEXT NOT NULL CHECK (category IN ('avis', 'suggestion', 'bug')),
    message TEXT NOT NULL,
    level INTEGER NOT NULL DEFAULT 1,
    platform TEXT NOT NULL DEFAULT 'pwa' CHECK (platform IN ('pwa', 'apk', 'web')),
    status TEXT NOT NULL DEFAULT 'nouveau' CHECK (status IN ('nouveau', 'en_cours', 'traité')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Si la table feedbacks existait déjà, ajouter les colonnes manquantes proprement
ALTER TABLE public.feedbacks ADD COLUMN IF NOT EXISTS platform TEXT NOT NULL DEFAULT 'pwa';

-- 6. SONDAGES JOUEURS & VOTES
CREATE TABLE IF NOT EXISTS public.polls (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    question TEXT NOT NULL,
    options JSONB NOT NULL DEFAULT '[]'::jsonb,
    target_platform TEXT NOT NULL DEFAULT 'all' CHECK (target_platform IN ('all', 'pwa', 'apk')),
    active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.poll_votes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    poll_id UUID NOT NULL REFERENCES public.polls(id) ON DELETE CASCADE,
    option_index INTEGER NOT NULL CHECK (option_index >= 0 AND option_index <= 10),
    session_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (poll_id, session_id)
);

-- 7. SESSIONS LIVE (HEARTBEAT RÉEL)
CREATE TABLE IF NOT EXISTS public.player_sessions (
    session_id TEXT PRIMARY KEY,
    player_name TEXT NOT NULL DEFAULT 'Joueur',
    level INTEGER NOT NULL DEFAULT 1,
    platform TEXT NOT NULL DEFAULT 'pwa',
    first_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_player_sessions_last_seen ON public.player_sessions(last_seen DESC);
CREATE INDEX IF NOT EXISTS idx_feedbacks_created_at ON public.feedbacks(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_poll_votes_poll_id ON public.poll_votes(poll_id);

-- ============================================================================
-- SÉCURITÉ ROW LEVEL SECURITY (RLS) — PRINCIPE DU MOINDRE PRIVILÈGE
-- Toutes les actions d'administration passent par les Vercel Serverless APIs
-- avec la clé SUPABASE_SERVICE_ROLE_KEY (jamais exposée côté navigateur).
-- ============================================================================

ALTER TABLE public.game_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedbacks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poll_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_sessions ENABLE ROW LEVEL SECURITY;

-- Supprimer les anciennes policies trop permissives si présentes
DROP POLICY IF EXISTS "Public insert feedbacks" ON public.feedbacks;
DROP POLICY IF EXISTS "Public select feedbacks" ON public.feedbacks;
DROP POLICY IF EXISTS "Public update feedbacks" ON public.feedbacks;

-- Lecture publique uniquement des données non-sensibles nécessaires au jeu
DROP POLICY IF EXISTS "Public read game_settings" ON public.game_settings;
CREATE POLICY "Public read game_settings" ON public.game_settings
    FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read enabled custom_levels" ON public.custom_levels;
CREATE POLICY "Public read enabled custom_levels" ON public.custom_levels
    FOR SELECT TO anon, authenticated USING (enabled = true);

DROP POLICY IF EXISTS "Public read enabled sponsors" ON public.sponsors;
CREATE POLICY "Public read enabled sponsors" ON public.sponsors
    FOR SELECT TO anon, authenticated USING (enabled = true);

DROP POLICY IF EXISTS "Public read active polls" ON public.polls;
CREATE POLICY "Public read active polls" ON public.polls
    FOR SELECT TO anon, authenticated USING (active = true);

-- Insertions publiques contrôlées (feedbacks et votes uniquement)
DROP POLICY IF EXISTS "Controlled public insert feedbacks" ON public.feedbacks;
CREATE POLICY "Controlled public insert feedbacks" ON public.feedbacks
    FOR INSERT TO anon, authenticated
    WITH CHECK (
        char_length(message) BETWEEN 1 AND 1000
        AND rating BETWEEN 1 AND 5
        AND status = 'nouveau'
    );

DROP POLICY IF EXISTS "Controlled public insert poll_votes" ON public.poll_votes;
CREATE POLICY "Controlled public insert poll_votes" ON public.poll_votes
    FOR INSERT TO anon, authenticated
    WITH CHECK (char_length(session_id) BETWEEN 4 AND 100);

-- Note : AUCUNE policy UPDATE/DELETE/SELECT globale pour anon sur feedbacks,
-- promo_codes ou player_sessions -> protégés 100% côté serveur via Service Role !

-- Seed initial de la config globale
INSERT INTO public.game_settings (id, version)
VALUES ('global', '3.0.0')
ON CONFLICT (id) DO NOTHING;
