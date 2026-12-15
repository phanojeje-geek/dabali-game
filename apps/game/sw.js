// Dabali Game v3 — Service Worker 100% Offline-First (dédié uniquement à la PWA Jeu)
const STATIC_CACHE = 'dabali-static-v1101';
const MEDIA_CACHE = 'dabali-media-v1101';
const API_CACHE = 'dabali-api-v1101';

const CORE_ASSETS = [
  '/',
  '/index.html',
  '/style.css',
  '/ota-updater.js',
  '/ota-version.json',
  '/script.js',
  '/vfx-engine.js',
  '/lottie-fx.js',
  '/audio-pro.js',
  '/glb-3d-engine.js',
  '/character-rig.js',
  '/physics-diorama.js',
  '/creatures-engine.js',
  '/rescue-stage.js',
  '/battle-stage.js',
  '/culture-canari.js',
  '/duel-pvp.js',
  '/assets/rescue_cave_bg.jpg',
  '/assets/rescue_banco_bg.jpg',
  '/assets/rescue_maquis_bg.jpg',
  '/assets/battle_village_bg.svg',
  '/assets/sprites/case_royale_3d.svg',
  '/assets/sprites/case_hut_3d.svg',
  '/assets/sprites/sorcerer_3d.svg',
  '/assets/sprites/zuma_turtle_3d.png',
  '/assets/sprites/bird_3d.png',
  '/assets/sprites/mouse_3d.png',
  '/assets/sprites/rabbit_3d.png',
  '/assets/sprites/crab_3d.png',
  '/assets/sprites/monkey_3d.png',
  '/assets/sprites/snake_3d.png',
  '/assets/sprites/spider_3d.png',
  '/assets/sprites/boulder_3d.png',
  '/assets/sprites/crocodile_3d.png',
  '/assets/sprites/wasp_3d.png',
  '/assets/sprites/chef_avatar_3d.png',
  '/assets/sprites/companion_avatar_3d.png',
  '/assets/sprites/mama_adjoua_3d.png',
  '/assets/sprites/petit_yao_3d.png',
  '/assets/sprites/livreur_moussa_3d.png',
  '/assets/sprites/canari_3d.png',
  '/assets/sprites/bastion_3d.png',
  '/assets/sprites/turret_3d.png',
  '/manifest.json',
  '/assets/icone_dabali.png',
  '/assets/icone_dabali_192.png',
  '/assets/splash_chef.webp',
  '/assets/background_game.webp',
  '/assets/map_saga_panoramic.webp',
  '/assets/alloco.png',
  '/assets/maggi.png',
  '/assets/bottle.png',
  '/assets/icon.svg',
  '/assets/sprites/attieke.svg',
  '/assets/sprites/poisson.svg',
  '/assets/sprites/piment.svg',
  '/assets/sprites/oignon.svg',
  '/assets/sprites/tomate.svg',
  '/assets/audio/voices/voice_youpi.mp3',
  '/assets/audio/voices/voice_waouh.mp3',
  '/assets/audio/voices/voice_doux_de.mp3',
  '/assets/audio/voices/voice_gate.mp3',
  '/assets/audio/voices/voice_garba_royal.mp3',
  '/assets/audio/voices/1.mp3',
  '/assets/audio/voices/2.mp3',
  '/assets/audio/voices/voice_bon_dabali.mp3',
  '/assets/audio/voices/voice_super_combo.mp3',
  '/assets/audio/voices/voice_victoire.mp3',
  '/assets/audio/voices/voice_bravo_chef.mp3',
  '/assets/audio/voices/voice_bonus_temps.mp3',
  '/assets/audio/voices/voice_code_promo.mp3',
  '/assets/audio/voices/voice_dommage.mp3',
  '/assets/audio/voices/voice_bienvenue.mp3',
  '/data/game_config.json'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch((err) => {
            console.warn('[SW] Precache skip:', url, err?.message || err);
          })
        )
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  const validCaches = new Set([STATIC_CACHE, MEDIA_CACHE, API_CACHE]);
  event.waitUntil(
    caches.keys()
      .then((names) =>
        Promise.all(names.map((name) => (validCaches.has(name) ? null : caches.delete(name))))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (!url.protocol.startsWith('http')) return;

  // Ne JAMAIS intercepter ni mettre en cache l'admin, la landing ou l'auth
  if (
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/landing') ||
    url.pathname.startsWith('/api/auth') ||
    url.pathname.startsWith('/api/stats') ||
    url.pathname.startsWith('/api/heartbeat')
  ) {
    return;
  }

  // 1. API lecture publique (/api/game-config, /api/polls) : Network-First avec fallback cache offline
  if (url.pathname === '/api/game-config' || url.pathname === '/api/polls') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(API_CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          if (url.pathname === '/api/game-config') {
            const fallback = await caches.match('/data/game_config.json');
            if (fallback) return fallback;
          }
          return new Response(JSON.stringify({ offline: true }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
          });
        })
    );
    return;
  }

  // 2. Navigation HTML du jeu : Network-First avec fallback /index.html offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && (url.pathname === '/' || url.pathname === '/index.html')) {
            const clone = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put('/index.html', clone));
          }
          return response;
        })
        .catch(async () => {
          return (await caches.match('/index.html')) || (await caches.match('/')) || new Response('Hors ligne', { status: 503 });
        })
    );
    return;
  }

  // 3. Scripts & Styles locaux : Stale-While-Revalidate (démarrage instantané + mise à jour silencieuse)
  if (url.origin === self.location.origin && (request.destination === 'script' || request.destination === 'style')) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request, { ignoreSearch: true });
        const networkPromise = fetch(request)
          .then((res) => {
            if (res && res.ok) cache.put(url.pathname, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || networkPromise;
      })
    );
    return;
  }

  // 4. Médias (audio, vidéo, images) : Cache-First avec mise en cache progressive pour jouer hors-ligne
  if (url.origin === self.location.origin && url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const cached = (await caches.match(request, { ignoreSearch: true })) || (await cache.match(request));
        if (cached) return cached;
        try {
          const networkRes = await fetch(request);
          if (networkRes && networkRes.ok && networkRes.status === 200) {
            cache.put(request, networkRes.clone());
          }
          return networkRes;
        } catch {
          return new Response('', { status: 503 });
        }
      })
    );
    return;
  }

  // 5. Ne PAS intercepter les CDN externes (FontAwesome / Google Fonts / Lottie) pour éviter tout blocage CSP / 503
  if (url.origin !== self.location.origin) {
    return;
  }
});
