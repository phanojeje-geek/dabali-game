// Vercel Serverless Function: /api/game-config
// Configuration dynamique v3.1 : Annonces, Pop-ups Sponsors, Niveaux No-Code, Musique Live (PWA+APK) & Effets VFX
// RBAC : Super-Admin peut tout modifier ; Éditeur peut modifier Niveaux, Annonces, Musique & VFX (Sponsors verrouillés Super-Admin)

import {
  setCorsHeaders,
  requireRole,
  parseJsonBody,
  sanitizeText,
  isValidHttpsUrl
} from './_lib/security.js';
import { supabaseFetch } from './_lib/supabase.js';

const DEFAULT_MUSIC = {
  enabled: true,
  featuredTrack: '',
  disabledBuiltIns: [],
  customTracks: []
};

const DEFAULT_VFX = {
  intensity: 'turbo',
  theme: 'classic',
  voicesEnabled: true,
  djembeEnabled: true,
  lottieEnabled: true
};

const DEFAULT_CONFIG = {
  version: '3.1.0',
  updatedAt: new Date().toISOString(),
  announcement: {
    enabled: true,
    badge: 'Événement',
    title: 'Bienvenue sur Dabali Game !',
    text: 'Nouveau tournoi du Garbaman ouvert à Abidjan !',
    target: 'all',
    asPopup: false
  },
  ads: [
    {
      id: 'ad-default-1',
      popupTitle: 'Partenaire Officiel Dabali 🇨🇮',
      ctaLabel: 'Commander sur WhatsApp',
      countdownSeconds: 5,
      partner: 'Garba Palace Abidjan',
      text: 'Le meilleur Garba chaud de Cocody ! Commandez direct sur WhatsApp avec -15%',
      code: 'GARBA15',
      link: 'https://wa.me/2250707070707',
      bannerUrl: 'assets/splash_chef.webp',
      frequency: 3,
      targetPlatform: 'all',
      enabled: true
    }
  ],
  customLevels: [],
  music: DEFAULT_MUSIC,
  vfx: DEFAULT_VFX,
  activePoll: null
};

let fallbackConfig = null;

function validateAnnouncement(raw) {
  if (!raw || typeof raw !== 'object') return DEFAULT_CONFIG.announcement;
  const target = ['all', 'pwa', 'apk'].includes(raw.target) ? raw.target : 'all';
  const sentAt = Number.isFinite(Number(raw.sentAt)) ? Number(raw.sentAt) : Date.now();
  return {
    enabled: Boolean(raw.enabled),
    badge: sanitizeText(raw.badge || 'Info', 30),
    title: sanitizeText(raw.title || 'Message du Chef', 80),
    text: sanitizeText(raw.text || '', 400),
    target,
    asPopup: Boolean(raw.asPopup),
    sentAt
  };
}

function validateMusic(raw) {
  if (!raw || typeof raw !== 'object') return DEFAULT_MUSIC;
  const disabledBuiltIns = Array.isArray(raw.disabledBuiltIns)
    ? raw.disabledBuiltIns.map(s => sanitizeText(String(s), 120)).filter(Boolean).slice(0, 20)
    : [];
  const customTracks = Array.isArray(raw.customTracks)
    ? raw.customTracks
        .filter(t => t && isValidHttpsUrl(t.url))
        .slice(0, 15)
        .map((t, idx) => ({
          id: sanitizeText(String(t.id || `track-${Date.now()}-${idx}`), 50),
          title: sanitizeText(t.title || `Piste Perso ${idx + 1}`, 70),
          url: t.url.trim(),
          enabled: t.enabled !== false
        }))
    : [];
  const rawFeat = sanitizeText(raw.featuredTrack || '', 300);
  const featuredTrack = rawFeat && (rawFeat.startsWith('assets/') || isValidHttpsUrl(rawFeat)) ? rawFeat : '';
  return {
    enabled: raw.enabled !== false,
    featuredTrack,
    disabledBuiltIns,
    customTracks
  };
}

function validateVfx(raw) {
  if (!raw || typeof raw !== 'object') return DEFAULT_VFX;
  return {
    intensity: ['normal', 'turbo', 'festif'].includes(raw.intensity) ? raw.intensity : 'turbo',
    theme: ['classic', 'maquis_night', 'independance', 'fete_or'].includes(raw.theme) ? raw.theme : 'classic',
    voicesEnabled: raw.voicesEnabled !== false,
    djembeEnabled: raw.djembeEnabled !== false,
    lottieEnabled: raw.lottieEnabled !== false
  };
}

function validateAds(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 30).map((ad, idx) => {
    const safeLink = isValidHttpsUrl(ad?.link) ? ad.link.trim() : 'https://dabaligame.fun';
    const targetPlatform = ['all', 'pwa', 'apk'].includes(ad?.targetPlatform || ad?.target_platform)
      ? (ad.targetPlatform || ad.target_platform)
      : 'all';
    const rawBanner = sanitizeText(ad?.bannerUrl || ad?.banner_url || '', 300);
    const safeBanner = rawBanner && (rawBanner.startsWith('assets/') || isValidHttpsUrl(rawBanner)) ? rawBanner : '';
    return {
      id: sanitizeText(String(ad?.id || `ad-${Date.now()}-${idx}`), 60),
      popupTitle: sanitizeText(ad?.popupTitle || ad?.popup_title || 'Partenaire Officiel Dabali 🇨🇮', 80),
      ctaLabel: sanitizeText(ad?.ctaLabel || ad?.cta_label || 'Visiter le Partenaire', 40),
      countdownSeconds: Math.min(15, Math.max(2, parseInt(ad?.countdownSeconds || ad?.countdown_seconds, 10) || 5)),
      partner: sanitizeText(ad?.partner || 'Partenaire Dabali', 80),
      text: sanitizeText(ad?.text || '', 300),
      code: sanitizeText(ad?.code || '', 32).toUpperCase(),
      link: safeLink,
      bannerUrl: safeBanner,
      frequency: Math.min(20, Math.max(1, parseInt(ad?.frequency, 10) || 3)),
      targetPlatform,
      enabled: Boolean(ad?.enabled)
    };
  });
}

function validateCustomLevels(list) {
  if (!Array.isArray(list)) return [];
  const validIngredients = ['attieke', 'poisson', 'piment', 'oignon', 'tomate', 'alloco', 'maggi', 'huile'];
  const validObstacleCells = ['crate', 'sachet', 'frozen', 'rock', 'fire'];

  return list.slice(0, 100).map((lvl) => {
    const cleanGoals = {};
    if (lvl?.goals && typeof lvl.goals === 'object') {
      for (const k of validIngredients) {
        const val = parseInt(lvl.goals[k], 10);
        if (val > 0) cleanGoals[k] = Math.min(99, val);
      }
    }
    if (Object.keys(cleanGoals).length === 0) {
      cleanGoals.attieke = 15;
      cleanGoals.poisson = 15;
    }

    const cleanGrid = Array.isArray(lvl?.obstaclesGrid || lvl?.obstacles_grid)
      ? (lvl.obstaclesGrid || lvl.obstacles_grid)
          .filter(cell => cell && Number.isInteger(cell.r) && Number.isInteger(cell.c)
            && cell.r >= 0 && cell.r < 8 && cell.c >= 0 && cell.c < 8
            && validObstacleCells.includes(cell.type))
          .slice(0, 32)
      : [];

    return {
      id: Math.min(500, Math.max(1, parseInt(lvl?.id || lvl?.level_number, 10) || 31)),
      name: sanitizeText(lvl?.name || 'Nouveau Quartier', 60),
      commune: sanitizeText(lvl?.commune || 'Abidjan', 40),
      landmark: sanitizeText(lvl?.landmark || 'Quartier personnalisé', 80),
      moves: Math.min(99, Math.max(8, parseInt(lvl?.moves, 10) || 25)),
      timeLimit: Math.min(600, Math.max(30, parseInt(lvl?.timeLimit || lvl?.time_limit, 10) || 90)),
      goals: cleanGoals,
      obstacles: ['none', 'sachet', 'caisse', 'both', 'custom'].includes(lvl?.obstacles) ? lvl.obstacles : 'none',
      obstaclesGrid: cleanGrid,
      enabled: lvl?.enabled !== false
    };
  });
}

async function readConfigFromSupabase(platform = 'all') {
  const [settingsRes, sponsorsRes, levelsRes, pollsRes] = await Promise.all([
    supabaseFetch('game_settings?id=eq.global&select=*', { preferServiceRole: true }),
    supabaseFetch('sponsors?select=*&order=created_at.desc', { preferServiceRole: true }),
    supabaseFetch('custom_levels?select=*&order=level_number.asc', { preferServiceRole: true }),
    supabaseFetch('polls?active=eq.true&select=*&order=created_at.desc&limit=1', { preferServiceRole: true })
  ]);

  if (!settingsRes.ok && !sponsorsRes.ok && !levelsRes.ok) {
    return null;
  }

  const settingsRow = Array.isArray(settingsRes.data) ? settingsRes.data[0] : null;
  const sponsorsRows = Array.isArray(sponsorsRes.data) ? sponsorsRes.data : [];
  const levelsRows = Array.isArray(levelsRes.data) ? levelsRes.data : [];
  const activePollRow = Array.isArray(pollsRes.data) ? pollsRes.data[0] : null;

  const ads = sponsorsRows.map(s => ({
    id: s.id,
    popupTitle: s.popup_title || 'Partenaire Officiel Dabali 🇨🇮',
    ctaLabel: s.cta_label || 'Visiter le Partenaire',
    countdownSeconds: s.countdown_seconds || 5,
    partner: s.partner,
    text: s.text,
    code: s.code || '',
    link: s.link,
    bannerUrl: s.banner_url || '',
    frequency: s.frequency || 3,
    targetPlatform: s.target_platform || 'all',
    enabled: Boolean(s.enabled)
  }));

  const customLevels = levelsRows.map(l => ({
    id: l.level_number,
    dbId: l.id,
    name: l.name,
    commune: l.commune || 'Abidjan',
    landmark: l.landmark || '',
    moves: l.moves || 25,
    timeLimit: l.time_limit || 90,
    goals: l.goals || {},
    obstacles: l.obstacles || 'none',
    obstaclesGrid: Array.isArray(l.obstacles_grid) ? l.obstacles_grid : [],
    enabled: l.enabled !== false
  }));

  let activePoll = null;
  if (activePollRow && (platform === 'all' || activePollRow.target_platform === 'all' || activePollRow.target_platform === platform)) {
    activePoll = {
      id: activePollRow.id,
      question: activePollRow.question,
      options: Array.isArray(activePollRow.options) ? activePollRow.options : [],
      targetPlatform: activePollRow.target_platform || 'all'
    };
  }

  return {
    source: 'supabase',
    version: settingsRow?.version || '3.1.0',
    updatedAt: settingsRow?.updated_at || new Date().toISOString(),
    announcement: settingsRow?.announcement || DEFAULT_CONFIG.announcement,
    music: settingsRow?.music_config || DEFAULT_MUSIC,
    vfx: settingsRow?.vfx_config || DEFAULT_VFX,
    ads: ads.length > 0 ? ads : (settingsRow ? [] : DEFAULT_CONFIG.ads),
    customLevels,
    activePoll
  };
}

export default async function handler(req, res) {
  setCorsHeaders(req, res, 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'GET') {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const platform = ['pwa', 'apk', 'web'].includes(url.searchParams.get('platform'))
      ? url.searchParams.get('platform')
      : 'all';

    res.setHeader('Cache-Control', 'no-store, max-age=0');

    const dbConfig = await readConfigFromSupabase(platform);
    if (dbConfig) {
      return res.status(200).json(dbConfig);
    }

    const base = fallbackConfig || DEFAULT_CONFIG;
    return res.status(200).json({ source: 'fallback', ...base });
  }

  if (req.method === 'POST') {
    const auth = requireRole(req, ['admin', 'editor']);
    if (!auth.ok) {
      return res.status(auth.status).json({ error: auth.error });
    }

    const body = parseJsonBody(req);
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ error: 'Corps de requête JSON invalide.' });
    }

    const existing = (await readConfigFromSupabase('all')) || fallbackConfig || DEFAULT_CONFIG;
    const announcement = validateAnnouncement(body.announcement ?? existing.announcement);
    const music = validateMusic(body.music ?? existing.music);
    const vfx = validateVfx(body.vfx ?? existing.vfx);
    const customLevels = validateCustomLevels(body.customLevels ?? existing.customLevels);
    // Sécurité RBAC : seul le Super-Admin peut modifier les sponsors / liens publicitaires !
    const ads = auth.role === 'admin'
      ? validateAds(body.ads ?? existing.ads)
      : existing.ads;

    const updatedAt = new Date().toISOString();
    let savedToSupabase = false;
    const warnings = [];

    const settingsSave = await supabaseFetch('game_settings?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=representation',
      body: {
        id: 'global',
        version: '3.1.0',
        announcement,
        music_config: music,
        vfx_config: vfx,
        updated_at: updatedAt
      }
    });

    if (settingsSave.ok) {
      savedToSupabase = true;

      if (auth.role === 'admin') {
        await supabaseFetch('sponsors?id=not.is.null', { method: 'DELETE' });
        if (ads.length > 0) {
          const sponsorsPayload = ads.map(a => ({
            popup_title: a.popupTitle,
            cta_label: a.ctaLabel,
            countdown_seconds: a.countdownSeconds,
            partner: a.partner,
            text: a.text,
            code: a.code,
            link: a.link,
            banner_url: a.bannerUrl,
            frequency: a.frequency,
            target_platform: a.targetPlatform,
            enabled: a.enabled,
            updated_at: updatedAt
          }));
          const spRes = await supabaseFetch('sponsors', { method: 'POST', body: sponsorsPayload });
          if (!spRes.ok) warnings.push(`Sponsors: ${spRes.error}`);
        }
      }

      await supabaseFetch('custom_levels?id=not.is.null', { method: 'DELETE' });
      if (customLevels.length > 0) {
        const levelsPayload = customLevels.map(l => ({
          level_number: l.id,
          name: l.name,
          commune: l.commune,
          landmark: l.landmark,
          moves: l.moves,
          time_limit: l.timeLimit,
          goals: l.goals,
          obstacles: l.obstacles,
          obstacles_grid: l.obstaclesGrid,
          enabled: l.enabled,
          updated_at: updatedAt
        }));
        const lvlRes = await supabaseFetch('custom_levels', { method: 'POST', body: levelsPayload });
        if (!lvlRes.ok) warnings.push(`Niveaux: ${lvlRes.error}`);
      }
    } else if (!settingsSave.skipped) {
      warnings.push(`Supabase (${settingsSave.error}) — exécutez 002_dabali_v3_1_music_vfx.sql si les nouvelles colonnes manquent.`);
    }

    fallbackConfig = {
      version: '3.1.0',
      updatedAt,
      announcement,
      music,
      vfx,
      ads,
      customLevels
    };

    return res.status(200).json({
      success: true,
      role: auth.role,
      persisted: savedToSupabase ? 'supabase' : 'memory-fallback',
      warnings,
      message: savedToSupabase
        ? 'Configuration publiée en direct sur PWA & APK !'
        : 'Publiée en cache serveur (pensez à exécuter 002_dabali_v3_1_music_vfx.sql sur Supabase).',
      config: fallbackConfig
    });
  }

  return res.status(405).json({ error: 'Méthode non autorisée' });
}
