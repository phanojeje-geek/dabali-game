-- ============================================================================
-- DABALI GAME v10.0 — MIGRATION 004 : MODE DUEL 1v1 EN LIGNE LIVE (WHATSAPP)
-- - Table public.duels sécurisée par RLS strict (aucun accès direct anonyme :
--   seul le backend Vercel via service_role manipule les salles & tokens !)
-- - Index sur code et expires_at pour des synchronisations < 5 ms
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.duels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    seed INTEGER NOT NULL,
    duration_sec INTEGER NOT NULL DEFAULT 90,
    status TEXT NOT NULL DEFAULT 'waiting'
        CHECK (status IN ('waiting', 'playing', 'finished', 'cancelled')),

    host_name TEXT NOT NULL DEFAULT 'Chef Hôte',
    host_token TEXT NOT NULL,
    host_score INTEGER NOT NULL DEFAULT 0,
    host_combo_max INTEGER NOT NULL DEFAULT 0,
    host_finished BOOLEAN NOT NULL DEFAULT FALSE,
    host_last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    host_pending_attacks JSONB NOT NULL DEFAULT '[]'::jsonb,

    guest_name TEXT,
    guest_token TEXT,
    guest_score INTEGER NOT NULL DEFAULT 0,
    guest_combo_max INTEGER NOT NULL DEFAULT 0,
    guest_finished BOOLEAN NOT NULL DEFAULT FALSE,
    guest_last_seen TIMESTAMPTZ,
    guest_pending_attacks JSONB NOT NULL DEFAULT '[]'::jsonb,

    started_at TIMESTAMPTZ,
    finished_at TIMESTAMPTZ,
    winner TEXT CHECK (winner IN ('host', 'guest', 'draw')),
    rematch_code TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours')
);

CREATE INDEX IF NOT EXISTS idx_duels_code ON public.duels (code);
CREATE INDEX IF NOT EXISTS idx_duels_expires_at ON public.duels (expires_at);
CREATE INDEX IF NOT EXISTS idx_duels_status_created ON public.duels (status, created_at DESC);

-- Sécurité maximale : RLS activé sans aucune policy anon/authenticated
-- (seul service_role côté API Vercel /api/duel peut lire/écrire les salles et tokens)
ALTER TABLE public.duels ENABLE ROW LEVEL SECURITY;

-- Fonction utilitaire de nettoyage des duels expirés (> 24h)
CREATE OR REPLACE FUNCTION public.cleanup_expired_duels()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM public.duels WHERE expires_at < NOW();
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$;
