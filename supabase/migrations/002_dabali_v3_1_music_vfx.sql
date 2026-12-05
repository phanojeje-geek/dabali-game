-- ============================================================================
-- DABALI GAME v3.1 — MIGRATION INCÉMENTALE (MUSIQUE LIVE, VFX NO-CODE, POP-UPS)
-- 100% idempotente : peut être exécutée sans risque sur votre base existante
-- ============================================================================

-- 1. Ajouter le pilotage Musique et Effets VFX/Thèmes dans game_settings
ALTER TABLE public.game_settings
    ADD COLUMN IF NOT EXISTS music_config JSONB NOT NULL DEFAULT '{
        "enabled": true,
        "featuredTrack": "",
        "disabledBuiltIns": [],
        "customTracks": []
    }'::jsonb;

ALTER TABLE public.game_settings
    ADD COLUMN IF NOT EXISTS vfx_config JSONB NOT NULL DEFAULT '{
        "intensity": "turbo",
        "theme": "classic",
        "voicesEnabled": true,
        "djembeEnabled": true,
        "lottieEnabled": true
    }'::jsonb;

-- 2. Ajouter le pilotage complet des Pop-ups sur la table sponsors
ALTER TABLE public.sponsors
    ADD COLUMN IF NOT EXISTS popup_title TEXT NOT NULL DEFAULT 'Partenaire Officiel Dabali 🇨🇮';

ALTER TABLE public.sponsors
    ADD COLUMN IF NOT EXISTS cta_label TEXT NOT NULL DEFAULT 'Visiter le Partenaire';

ALTER TABLE public.sponsors
    ADD COLUMN IF NOT EXISTS countdown_seconds INTEGER NOT NULL DEFAULT 5
        CHECK (countdown_seconds >= 2 AND countdown_seconds <= 15);
