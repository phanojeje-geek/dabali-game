// Dabali Studio v3 — Contrôleur Administration No-Code & Sécurisé
// Zéro clé en dur, zéro connexion directe : authentification 100% serveur via /api/auth (cookie HttpOnly)

const BASE_LEVELS = [
    { id: 1, name: "Deux Plateaux", commune: "Cocody", moves: 20, goals: "🍚10, 🐟10", obstacles: "Aucun" },
    { id: 2, name: "Angré", commune: "Cocody", moves: 22, goals: "🍚12, 🐟12, 🌶️10", obstacles: "Sachets" },
    { id: 3, name: "Riviera 3", commune: "Cocody", moves: 24, goals: "🍚15, 🐟15, 🍾10", obstacles: "Sachets" },
    { id: 4, name: "Palmeraie", commune: "Cocody", moves: 26, goals: "🍚18, 🐟18, 🌶️12, 🧅12", obstacles: "Caisses" },
    { id: 5, name: "Anono", commune: "Cocody", moves: 30, goals: "🍚20, 🐟20, 🌶️15, 🧅15, 🍾10", obstacles: "Sachets + Caisses" },
    { id: 6, name: "Maroc", commune: "Yopougon", moves: 25, goals: "🍚20, 🐟15, 🌶️15", obstacles: "Sachets" },
    { id: 7, name: "Niangon", commune: "Yopougon", moves: 26, goals: "🍚22, 🐟18, 🍾12", obstacles: "Caisses" },
    { id: 8, name: "Selmer", commune: "Yopougon", moves: 28, goals: "🍚25, 🐟20, 🌶️15", obstacles: "Sachets + Caisses" },
    { id: 9, name: "Siporex", commune: "Yopougon", moves: 30, goals: "🍚25, 🐟25, 🍾15", obstacles: "Caisses" },
    { id: 10, name: "Toits Rouges", commune: "Yopougon", moves: 32, goals: "🍚30, 🐟25, 🌶️20", obstacles: "Sachets + Caisses" }
];

const OBSTACLE_EMOJIS = {
    crate: '📦',
    sachet: '🛍️',
    frozen: '🧊',
    rock: '🪨',
    fire: '🔥'
};

const BUILTIN_TRACKS = [
    { src: 'assets/audio/music/track1_dabali_game.mp3', label: 'Track 1 — Dabali Game' },
    { src: 'assets/audio/music/track2_amapiano.mp3', label: 'Track 2 — Amapiano Beat' },
    { src: 'assets/audio/music/track3_on_bouge.mp3', label: 'Track 3 — On Bouge' },
    { src: 'assets/audio/music/track4_fais_ton_malin.mp3', label: 'Track 4 — Fais Ton Malin' },
    { src: 'assets/audio/music/track5_rap_gang.mp3', label: 'Track 5 — Rap Gang' },
    { src: 'assets/audio/music/track6_african_drums.mp3', label: 'Track 6 — African Drums' },
    { src: 'assets/audio/music/track7_mes_abonnes.mp3', label: 'Track 7 — Mes Abonnés' }
];

let currentUserRole = 'admin';

let state = {
    version: '3.1.0',
    announcement: {
        enabled: true,
        badge: 'Événement',
        title: 'Bienvenue sur Dabali Game !',
        text: 'Nouveau tournoi du Garbaman ouvert à Abidjan !',
        target: 'all',
        asPopup: false
    },
    music: {
        enabled: true,
        featuredTrack: '',
        disabledBuiltIns: [],
        customTracks: []
    },
    vfx: {
        intensity: 'turbo',
        theme: 'classic',
        voicesEnabled: true,
        djembeEnabled: true,
        lottieEnabled: true
    },
    ads: [],
    customLevels: []
};

let allFeedbacks = [];
let allPolls = [];
let allPromos = [];
let allPlayersHistory = [];
let currentFbFilter = 'all';
let currentBrush = 'crate';
let editorGridMap = new Map(); // "r-c" => obstacleType
let liveRefreshInterval = null;

function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/[&<>'"]/g, tag => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
    }[tag] || tag));
}

function safeHref(url) {
    if (typeof url !== 'string') return '#';
    const trimmed = url.trim();
    if (/^https?:\/\//i.test(trimmed)) return escapeHtml(trimmed);
    return '#';
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle';
    toast.innerHTML = `<i class="fas ${icon}"></i> <span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(40px)';
        setTimeout(() => toast.remove(), 300);
    }, 3800);
}

async function apiFetch(path, options = {}) {
    const res = await fetch(path, {
        credentials: 'include',
        headers: {
            ...(options.body ? { 'Content-Type': 'application/json' } : {}),
            ...(options.headers || {})
        },
        ...options
    });
    if (res.status === 401 && path !== '/api/auth') {
        handleSessionExpired();
    }
    return res;
}

function handleSessionExpired() {
    if (liveRefreshInterval) clearInterval(liveRefreshInterval);
    document.getElementById('dashboard-app')?.classList.add('hidden');
    document.getElementById('login-modal')?.classList.remove('hidden');
}

// ============================================================================
// INITIALISATION & AUTHENTIFICATION SERVEUR
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
    bindUIEvents();
    buildLevelGridEditor();
    checkServerSession();
});

async function checkServerSession() {
    try {
        const res = await apiFetch('/api/auth');
        const data = await res.json();
        if (data.authenticated) {
            enterDashboard(data.role || 'admin');
        } else {
            document.getElementById('login-modal')?.classList.remove('hidden');
            if (data.serverConfigured === false) {
                const err = document.getElementById('login-error');
                if (err) {
                    err.textContent = 'ADMIN_SECRET_KEY non configurée dans les variables Vercel.';
                    err.classList.remove('hidden');
                }
            }
        }
    } catch {
        document.getElementById('login-modal')?.classList.remove('hidden');
    }
}

function applyRolePermissions(role) {
    currentUserRole = role === 'editor' ? 'editor' : 'admin';
    const isAdmin = currentUserRole === 'admin';
    const badge = document.getElementById('role-badge');
    if (badge) {
        badge.textContent = isAdmin ? '👑 SUPER-ADMIN' : '✏️ ÉDITEUR';
    }
    document.querySelectorAll('[data-admin-only="true"]').forEach(el => {
        el.style.display = isAdmin ? '' : 'none';
    });
}

let hasHydratedForms = false;

function enterDashboard(role = 'admin') {
    applyRolePermissions(role);
    document.getElementById('login-modal')?.classList.add('hidden');
    document.getElementById('dashboard-app')?.classList.remove('hidden');
    hasHydratedForms = false;
    switchTab('tab-overview');
    refreshAllData(false, true);
    if (liveRefreshInterval) clearInterval(liveRefreshInterval);
    liveRefreshInterval = setInterval(() => {
        if (document.visibilityState === 'visible') {
            refreshAllData(false, false);
        }
    }, 15000);
}

function bindUIEvents() {
    // Login form
    document.getElementById('login-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const pinInput = document.getElementById('admin-pin');
        const errEl = document.getElementById('login-error');
        const submitBtn = document.getElementById('login-submit-btn');
        const password = pinInput ? pinInput.value.trim() : '';
        if (!password) return;

        if (submitBtn) submitBtn.disabled = true;
        errEl?.classList.add('hidden');

        try {
            const res = await apiFetch('/api/auth', {
                method: 'POST',
                body: JSON.stringify({ password })
            });
            const data = await res.json();
            if (res.ok && data.authenticated) {
                if (pinInput) pinInput.value = '';
                enterDashboard(data.role || 'admin');
                showToast(data.message || 'Connexion sécurisée réussie !', 'success');
            } else {
                if (errEl) {
                    errEl.textContent = data.error || 'Clé administrateur invalide.';
                    errEl.classList.remove('hidden');
                }
            }
        } catch (err) {
            if (errEl) {
                errEl.textContent = 'Erreur réseau : ' + err.message;
                errEl.classList.remove('hidden');
            }
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    });

    document.getElementById('toggle-pwd-btn')?.addEventListener('click', () => {
        const input = document.getElementById('admin-pin');
        const icon = document.getElementById('toggle-pwd-icon');
        if (!input || !icon) return;
        input.type = input.type === 'password' ? 'text' : 'password';
        icon.className = input.type === 'password' ? 'fas fa-eye' : 'fas fa-eye-slash';
    });

    document.getElementById('logout-btn')?.addEventListener('click', async () => {
        await apiFetch('/api/auth', { method: 'DELETE' }).catch(() => {});
        handleSessionExpired();
        showToast('Déconnecté en toute sécurité.', 'info');
    });

    // Navigation & Mobile Drawer
    const closeMobileSidebar = () => {
        document.getElementById('admin-sidebar')?.classList.remove('mobile-open');
        document.getElementById('sidebar-backdrop')?.classList.add('hidden');
        document.body.style.overflow = '';
    };
    const openMobileSidebar = () => {
        document.getElementById('admin-sidebar')?.classList.add('mobile-open');
        document.getElementById('sidebar-backdrop')?.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    };
    document.getElementById('mobile-menu-btn')?.addEventListener('click', openMobileSidebar);
    document.getElementById('mobile-menu-close')?.addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebar-backdrop')?.addEventListener('click', closeMobileSidebar);

    document.querySelectorAll('.sidebar-nav .nav-item').forEach(btn => {
        btn.addEventListener('click', () => {
            switchTab(btn.dataset.tab);
            closeMobileSidebar();
        });
    });
    document.querySelectorAll('[data-go-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
            switchTab(btn.dataset.goTab);
            closeMobileSidebar();
        });
    });

    // Close modals (bouton fermer, clic fond, touche Échap)
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.getElementById(btn.dataset.closeModal)?.classList.add('hidden');
        });
    });
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) overlay.classList.add('hidden');
        });
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(el => el.classList.add('hidden'));
        }
    });

    // Topbar actions
    document.getElementById('sync-now-btn')?.addEventListener('click', () => syncConfigToCloud(false));
    document.getElementById('refresh-all-btn')?.addEventListener('click', () => refreshAllData(true, true));

    // Sponsors & Announcement
    document.getElementById('btn-open-ad-modal')?.addEventListener('click', () => openAdModal());
    document.getElementById('ad-form')?.addEventListener('submit', handleAdSubmit);
    document.getElementById('btn-save-announcement')?.addEventListener('click', () => {
        saveAnnouncementFromForm(true);
        syncConfigToCloud(true);
    });

    ['ad-partner', 'ad-text', 'ad-code', 'ad-link'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', updateSimulatorFromInputs);
    });

    // Levels No-Code
    document.getElementById('btn-open-level-modal')?.addEventListener('click', () => openLevelModal());
    document.getElementById('level-form')?.addEventListener('submit', handleLevelSubmit);

    // Promo Codes
    document.getElementById('btn-open-promo-modal')?.addEventListener('click', () => {
        document.getElementById('promo-form')?.reset();
        document.getElementById('promo-modal')?.classList.remove('hidden');
    });
    document.getElementById('promo-form')?.addEventListener('submit', handlePromoSubmit);

    // Polls
    document.getElementById('btn-open-poll-modal')?.addEventListener('click', () => {
        document.getElementById('poll-form')?.reset();
        document.getElementById('poll-modal')?.classList.remove('hidden');
    });
    document.getElementById('poll-form')?.addEventListener('submit', handlePollSubmit);

    // Feedback filters
    document.querySelectorAll('.filter-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            currentFbFilter = chip.dataset.fbFilter || 'all';
            renderFeedbacks();
        });
    });

    // Historique Joueurs (recherche, filtres & export CSV)
    document.getElementById('players-search-input')?.addEventListener('input', renderPlayersHistory);
    document.getElementById('players-status-filter')?.addEventListener('change', renderPlayersHistory);
    document.getElementById('players-platform-filter')?.addEventListener('change', renderPlayersHistory);
    document.getElementById('btn-export-players-csv')?.addEventListener('click', exportPlayersHistoryCsv);

    // Settings
    document.getElementById('btn-test-api')?.addEventListener('click', testApiConnection);
    document.getElementById('btn-show-sql')?.addEventListener('click', () => {
        document.getElementById('sql-modal')?.classList.remove('hidden');
    });

    // Studio Musique & Effets VFX No-Code
    document.getElementById('btn-save-studio-fx')?.addEventListener('click', () => {
        saveStudioFxFromForm();
        syncConfigToCloud();
    });
    document.getElementById('btn-add-custom-track')?.addEventListener('click', handleAddCustomTrack);

    // Smart game URL for local dev vs prod
    const openGameLink = document.getElementById('open-game-link');
    if (openGameLink && (location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.hostname.endsWith('.localhost'))) {
        openGameLink.setAttribute('href', 'http://game.localhost:3002/');
    }
}

function switchTab(tabId) {
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => {
        c.classList.remove('active');
        c.classList.add('hidden');
    });
    document.querySelector(`.sidebar-nav .nav-item[data-tab="${tabId}"]`)?.classList.add('active');
    const targetTab = document.getElementById(tabId);
    if (targetTab) {
        targetTab.classList.remove('hidden');
        targetTab.classList.add('active');
    }
    const mainEl = document.querySelector('.main-content');
    if (mainEl) mainEl.scrollTop = 0;
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const titles = {
        'tab-overview': "Vue d'ensemble",
        'tab-players': 'Historique des Joueurs',
        'tab-levels': 'Niveaux No-Code (Grille 8×8)',
        'tab-studio-fx': 'Musique en Direct & Effets 3D',
        'tab-sponsors': 'Sponsors & Pop-ups',
        'tab-promos': 'Codes Promo Dynamiques',
        'tab-feedbacks': 'Avis, Idées & Bugs',
        'tab-polls': 'Sondages Joueurs',
        'tab-settings': 'Supabase & Sécurité'
    };
    const titleEl = document.getElementById('page-title');
    if (titleEl) titleEl.textContent = titles[tabId] || 'Dabali Studio';
}

// ============================================================================
// CHARGEMENT GLOBAL DES DONNÉES
// ============================================================================
async function refreshAllData(manual = false, syncForms = false) {
    try {
        const requests = [
            apiFetch('/api/game-config'),
            apiFetch('/api/stats'),
            apiFetch('/api/heartbeat'),
            apiFetch('/api/feedback'),
            apiFetch('/api/polls'),
            currentUserRole === 'admin' ? apiFetch('/api/promo') : Promise.resolve({ ok: false })
        ];
        const [cfgRes, statsRes, hbRes, fbRes, pollsRes, promosRes] = await Promise.all(requests);

        if (cfgRes.ok) {
            const cfg = await cfgRes.json();
            if (cfg) {
                const shouldHydrate = !hasHydratedForms || syncForms;
                state = {
                    version: cfg.version || '3.2.0',
                    announcement: shouldHydrate ? (cfg.announcement || state.announcement) : state.announcement,
                    music: shouldHydrate ? (cfg.music || state.music) : state.music,
                    vfx: shouldHydrate ? (cfg.vfx || state.vfx) : state.vfx,
                    ads: Array.isArray(cfg.ads) ? cfg.ads : [],
                    customLevels: Array.isArray(cfg.customLevels) ? cfg.customLevels : []
                };
                renderAds();
                renderLevels();
                if (shouldHydrate) {
                    renderAnnouncement();
                    renderStudioFx();
                    hasHydratedForms = true;
                }
                renderSimulator();
            }
        }

        if (statsRes.ok) {
            const statsData = await statsRes.json();
            renderGlobalStats(statsData);
        }

        if (hbRes.ok) {
            const hbData = await hbRes.json();
            allPlayersHistory = Array.isArray(hbData.history) ? hbData.history : (hbData.sessions || []);
            renderLiveSessions(hbData.sessions || [], hbData.onlineCount || 0);
            renderPlayersHistory(hbData);
        }

        if (fbRes.ok) {
            const fbData = await fbRes.json();
            allFeedbacks = fbData.feedbacks || [];
            updateFeedbackCounters();
            renderFeedbacks();
        }

        if (pollsRes.ok) {
            const pollsData = await pollsRes.json();
            allPolls = pollsData.polls || [];
            renderPolls();
        }

        if (promosRes.ok) {
            const promosData = await promosRes.json();
            allPromos = promosData.promos || [];
            renderPromos();
        }

        if (manual) showToast('Toutes les données sont à jour !', 'success');
    } catch (e) {
        if (manual) showToast('Erreur actualisation : ' + e.message, 'error');
    }
}

function renderGlobalStats(data) {
    const s = data?.stats || {};
    const onlineEl = document.getElementById('stat-online-players');
    if (onlineEl) onlineEl.innerHTML = `<span class="pulse-dot"></span> ${s.onlineCount ?? 0}`;

    const splitEl = document.getElementById('stat-platform-split');
    const webAndPwa = (s.platforms?.pwa || 0) + (s.platforms?.web || 0);
    if (splitEl) splitEl.textContent = `Web/PWA: ${webAndPwa} • APK: ${s.platforms?.apk || 0}`;

    const customCount = state.customLevels.length;
    const lvlCountEl = document.getElementById('stat-levels-count');
    if (lvlCountEl) lvlCountEl.textContent = String(30 + customCount);
    const lvlSubEl = document.getElementById('stat-custom-levels-sub');
    if (lvlSubEl) lvlSubEl.textContent = `30 Saga + ${customCount} No-Code`;

    const adsCountEl = document.getElementById('stat-ads-count');
    if (adsCountEl) adsCountEl.textContent = String(state.ads.filter(a => a.enabled).length);
    const annEl = document.getElementById('stat-announcement-status');
    if (annEl) annEl.textContent = `Annonce: ${state.announcement?.enabled ? 'Active' : 'Off'}`;

    const ratingEl = document.getElementById('stat-avg-rating');
    if (ratingEl) ratingEl.textContent = `${s.averageRating ?? 5.0} ⭐`;
    const fbSumEl = document.getElementById('stat-feedback-summary');
    if (fbSumEl) fbSumEl.textContent = `${s.totalFeedbacks ?? 0} avis (${s.unreadFeedbacks ?? 0} nouveaux)`;

    const votesEl = document.getElementById('stat-poll-votes');
    if (votesEl) votesEl.textContent = String(s.totalPollVotes ?? 0);

    const promosEl = document.getElementById('stat-promo-uses');
    if (promosEl) promosEl.textContent = String(s.totalPromoUses ?? 0);

    const badge = document.getElementById('supabase-status-badge');
    if (badge) {
        if (data?.supabaseConnected) {
            badge.className = 'badge badge-green';
            badge.textContent = 'Supabase connecté (Persistance Cloud Active)';
        } else {
            badge.className = 'badge';
            badge.textContent = 'Mode Secours (Exécutez la migration SQL)';
        }
    }
}

function renderLiveSessions(sessions, count) {
    const badge = document.getElementById('live-players-badge');
    if (badge) badge.textContent = `${count} actif${count > 1 ? 's' : ''}`;

    const tbody = document.getElementById('live-players-tbody');
    if (!tbody) return;

    if (!sessions.length) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:22px; color:#94A3B8;">Aucun joueur en ligne en ce moment.</td></tr>`;
        return;
    }

    tbody.innerHTML = sessions.map(s => `
        <tr>
            <td><strong>${escapeHtml(s.playerName)}</strong></td>
            <td><span class="badge badge-gold">Niv. ${escapeHtml(s.level)}</span></td>
            <td><span class="badge">${escapeHtml((s.platform || 'pwa').toUpperCase())}</span></td>
            <td>${s.lastSeenSecondsAgo < 20 ? "À l'instant" : `Il y a ${s.lastSeenSecondsAgo}s`}</td>
        </tr>
    `).join('');
}

function formatDateTimeFr(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '-';
    return d.toLocaleString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function formatRelativeAgo(seconds) {
    const s = Math.max(0, Number(seconds) || 0);
    if (s < 25) return "À l'instant";
    if (s < 60) return `Il y a ${s}s`;
    const mins = Math.round(s / 60);
    if (mins < 60) return `Il y a ${mins} min`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return `Il y a ${hrs} h`;
    const days = Math.round(hrs / 24);
    return `Il y a ${days} j`;
}

function renderPlayersHistory(hbMeta) {
    const history = Array.isArray(allPlayersHistory) ? allPlayersHistory : [];
    const onlineCount = history.filter(h => h.isOnline).length;
    const uniqueCount = hbMeta && typeof hbMeta.uniquePlayersCount === 'number'
        ? hbMeta.uniquePlayersCount
        : new Set(history.map(h => (h.playerName || 'Joueur').trim().toLowerCase())).size;
    const webPwaCount = history.filter(h => h.platform === 'pwa' || h.platform === 'web').length;
    const apkCount = history.filter(h => h.platform === 'apk').length;
    const maxLvl = history.reduce((m, h) => Math.max(m, Number(h.level) || 1), 1);

    const quickCountEl = document.getElementById('quick-history-count');
    if (quickCountEl) quickCountEl.textContent = String(history.length);
    const statOnlineEl = document.getElementById('history-stat-online');
    if (statOnlineEl) statOnlineEl.textContent = String(onlineCount);
    const statTotalEl = document.getElementById('history-stat-total');
    if (statTotalEl) statTotalEl.textContent = String(history.length);
    const statUniqueEl = document.getElementById('history-stat-unique');
    if (statUniqueEl) statUniqueEl.textContent = `${uniqueCount} pseudo${uniqueCount > 1 ? 's' : ''} distinct${uniqueCount > 1 ? 's' : ''}`;
    const statPlatformsEl = document.getElementById('history-stat-platforms');
    if (statPlatformsEl) statPlatformsEl.textContent = `${webPwaCount} / ${apkCount}`;
    const statMaxEl = document.getElementById('history-stat-maxlvl');
    if (statMaxEl) statMaxEl.textContent = `Niv. ${maxLvl}`;

    const tbody = document.getElementById('players-history-tbody');
    if (!tbody) return;

    const searchVal = (document.getElementById('players-search-input')?.value || '').trim().toLowerCase();
    const statusFilter = document.getElementById('players-status-filter')?.value || 'all';
    const platformFilter = document.getElementById('players-platform-filter')?.value || 'all';

    const filtered = history.filter(item => {
        if (statusFilter === 'online' && !item.isOnline) return false;
        if (statusFilter === 'offline' && item.isOnline) return false;
        if (platformFilter !== 'all' && (item.platform || 'pwa') !== platformFilter) return false;
        if (searchVal) {
            const hay = `${item.playerName || ''} ${item.sessionId || ''} niv ${item.level || ''}`.toLowerCase();
            if (!hay.includes(searchVal)) return false;
        }
        return true;
    });

    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:26px; color:#94A3B8;">Aucun joueur trouvé pour ce filtre.</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(p => {
        const statusBadge = p.isOnline
            ? `<span class="badge badge-green"><span class="pulse-dot" style="width:7px;height:7px;margin-right:4px;"></span>En ligne</span>`
            : `<span class="badge badge-inactive">Hors ligne</span>`;
        const plat = (p.platform || 'pwa').toUpperCase();
        return `
            <tr>
                <td>
                    <strong>${escapeHtml(p.playerName || 'Joueur')}</strong>
                    <div style="font-size:0.73rem;color:#94A3B8;font-family:monospace;">Réf: ${escapeHtml(p.sessionId || '-')}</div>
                </td>
                <td>${statusBadge}</td>
                <td><span class="badge badge-gold">Niv. ${escapeHtml(p.level || 1)}</span></td>
                <td><span class="badge">${escapeHtml(plat)}</span></td>
                <td style="white-space:nowrap;font-size:0.82rem;color:#CBD5E1;">${escapeHtml(formatDateTimeFr(p.firstSeen))}</td>
                <td style="white-space:nowrap;font-size:0.82rem;">
                    <div>${escapeHtml(formatDateTimeFr(p.lastSeen))}</div>
                    <div style="font-size:0.73rem;color:#94A3B8;">${escapeHtml(formatRelativeAgo(p.lastSeenSecondsAgo))}</div>
                </td>
                <td style="white-space:nowrap;font-size:0.82rem;color:#94A3B8;">${escapeHtml(p.durationMinutes || 1)} min</td>
            </tr>
        `;
    }).join('');
}

function csvSafeCell(value) {
    let str = String(value ?? '').replace(/"/g, '""');
    // Protection anti CSV Formula Injection (=, +, -, @)
    if (/^[=+\-@]/.test(str)) str = "'" + str;
    return `"${str}"`;
}

function exportPlayersHistoryCsv() {
    if (!allPlayersHistory.length) {
        showToast("Aucun joueur à exporter pour l'instant.", 'info');
        return;
    }
    const headers = ['Pseudo', 'Reference_Session', 'Statut', 'Niveau', 'Plateforme', 'Premiere_Visite', 'Derniere_Activite', 'Duree_Min'];
    const rows = allPlayersHistory.map(p => [
        csvSafeCell(p.playerName || 'Joueur'),
        csvSafeCell(p.sessionId || ''),
        csvSafeCell(p.isOnline ? 'En ligne' : 'Hors ligne'),
        csvSafeCell(p.level || 1),
        csvSafeCell((p.platform || 'pwa').toUpperCase()),
        csvSafeCell(formatDateTimeFr(p.firstSeen)),
        csvSafeCell(formatDateTimeFr(p.lastSeen)),
        csvSafeCell(p.durationMinutes || 1)
    ].join(';'));

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dabali-historique-joueurs-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Historique CSV téléchargé !', 'success');
}

// ============================================================================
// CONSTRUCTEUR DE NIVEAUX NO-CODE (GRILLE 8x8)
// ============================================================================
function buildLevelGridEditor() {
    const container = document.getElementById('level-grid-editor');
    if (!container) return;
    container.innerHTML = '';

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const cell = document.createElement('button');
            cell.type = 'button';
            cell.className = 'editor-cell';
            cell.dataset.r = String(r);
            cell.dataset.c = String(c);
            cell.addEventListener('click', () => {
                const key = `${r}-${c}`;
                if (currentBrush === 'erase') {
                    editorGridMap.delete(key);
                } else {
                    editorGridMap.set(key, currentBrush);
                }
                refreshGridEditorVisual();
            });
            container.appendChild(cell);
        }
    }

    document.querySelectorAll('#brush-palette .brush-btn[data-brush]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#brush-palette .brush-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentBrush = btn.dataset.brush;
        });
    });

    document.getElementById('btn-clear-grid')?.addEventListener('click', () => {
        editorGridMap.clear();
        refreshGridEditorVisual();
    });
}

function refreshGridEditorVisual() {
    document.querySelectorAll('#level-grid-editor .editor-cell').forEach(cell => {
        const key = `${cell.dataset.r}-${cell.dataset.c}`;
        const obs = editorGridMap.get(key);
        cell.textContent = obs ? (OBSTACLE_EMOJIS[obs] || '') : '';
        cell.classList.toggle('has-obstacle', Boolean(obs));
    });
}

function renderLevels() {
    const tbody = document.getElementById('levels-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    // Custom No-Code Levels en tête pour visibilité immédiate
    state.customLevels.forEach(lvl => {
        const tr = document.createElement('tr');
        tr.style.background = 'rgba(16, 185, 129, 0.08)';
        const obsCount = Array.isArray(lvl.obstaclesGrid) ? lvl.obstaclesGrid.length : 0;
        tr.innerHTML = `
            <td><strong style="color:#10B981;">Niveau ${escapeHtml(lvl.id)} ✨</strong></td>
            <td><strong>${escapeHtml(lvl.name)}</strong><div style="font-size:0.75rem;color:#94A3B8;">${escapeHtml(lvl.commune || 'Abidjan')}</div></td>
            <td>${escapeHtml(lvl.moves)} coups • ${escapeHtml(lvl.timeLimit || 90)}s</td>
            <td><span style="font-size:0.85rem;color:#FFD700;">${escapeHtml(formatGoals(lvl.goals))}</span></td>
            <td>${obsCount > 0 ? `${obsCount} cases placées` : escapeHtml(lvl.obstacles || 'Aucun')}</td>
            <td>
                <button type="button" class="action-icon-btn" title="Modifier" data-edit-level="${escapeHtml(lvl.id)}"><i class="fas fa-edit"></i></button>
                <button type="button" class="action-icon-btn delete" title="Supprimer" data-del-level="${escapeHtml(lvl.id)}"><i class="fas fa-trash-alt"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    tbody.querySelectorAll('[data-edit-level]').forEach(btn => {
        btn.addEventListener('click', () => openLevelModal(parseInt(btn.dataset.editLevel, 10)));
    });
    tbody.querySelectorAll('[data-del-level]').forEach(btn => {
        btn.addEventListener('click', () => deleteLevel(parseInt(btn.dataset.delLevel, 10)));
    });

    // Aperçu des niveaux de base Saga
    BASE_LEVELS.forEach(lvl => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong style="color:#FFD700;">Niveau ${lvl.id}</strong></td>
            <td>${escapeHtml(lvl.name)} <span style="color:#64748B;font-size:0.78rem;">(${escapeHtml(lvl.commune)})</span></td>
            <td>${lvl.moves} coups</td>
            <td><span style="font-size:0.85rem;">${escapeHtml(lvl.goals)}</span></td>
            <td><span style="font-size:0.85rem;color:#94A3B8;">${escapeHtml(lvl.obstacles)}</span></td>
            <td><span class="badge badge-active">Saga de base</span></td>
        `;
        tbody.appendChild(tr);
    });
}

function openLevelModal(editLevelId = null) {
    document.getElementById('level-form')?.reset();
    editorGridMap.clear();

    const existing = editLevelId ? state.customLevels.find(l => l.id === editLevelId) : null;
    if (existing) {
        document.getElementById('level-modal-title').textContent = `Modifier le Niveau ${existing.id}`;
        document.getElementById('level-number').value = existing.id;
        document.getElementById('level-moves').value = existing.moves;
        document.getElementById('level-time').value = existing.timeLimit || 90;
        document.getElementById('level-name').value = existing.name;
        document.getElementById('level-commune').value = existing.commune || 'Abidjan';
        ['attieke', 'poisson', 'piment', 'oignon', 'tomate', 'alloco', 'maggi', 'huile'].forEach(k => {
            const el = document.getElementById(`goal-${k}`);
            if (el) el.value = existing.goals?.[k] || 0;
        });
        (existing.obstaclesGrid || []).forEach(cell => {
            editorGridMap.set(`${cell.r}-${cell.c}`, cell.type);
        });
    } else {
        document.getElementById('level-modal-title').textContent = 'Constructeur de Niveau No-Code';
        const maxId = state.customLevels.reduce((m, l) => Math.max(m, l.id), 30);
        document.getElementById('level-number').value = maxId + 1;
    }

    refreshGridEditorVisual();
    document.getElementById('level-modal')?.classList.remove('hidden');
}

function handleLevelSubmit(e) {
    e.preventDefault();
    const id = parseInt(document.getElementById('level-number').value, 10);
    const moves = parseInt(document.getElementById('level-moves').value, 10);
    const timeLimit = parseInt(document.getElementById('level-time').value, 10) || 95;
    const name = document.getElementById('level-name').value.trim();
    const commune = document.getElementById('level-commune').value.trim() || 'Abidjan';

    const goals = {};
    ['attieke', 'poisson', 'piment', 'oignon', 'tomate', 'alloco', 'maggi', 'huile'].forEach(k => {
        const val = parseInt(document.getElementById(`goal-${k}`)?.value, 10) || 0;
        if (val > 0) goals[k] = val;
    });

    if (Object.keys(goals).length === 0) {
        showToast('Choisis au moins un ingrédient objectif !', 'error');
        return;
    }

    const obstaclesGrid = [];
    for (const [key, type] of editorGridMap.entries()) {
        const [r, c] = key.split('-').map(Number);
        obstaclesGrid.push({ r, c, type });
    }

    const newLevel = {
        id,
        name,
        commune,
        landmark: `${name} (${commune})`,
        moves,
        timeLimit,
        goals,
        obstacles: obstaclesGrid.length > 0 ? 'custom' : 'none',
        obstaclesGrid,
        enabled: true
    };

    state.customLevels = state.customLevels.filter(l => l.id !== id);
    state.customLevels.push(newLevel);
    state.customLevels.sort((a, b) => a.id - b.id);

    document.getElementById('level-modal')?.classList.add('hidden');
    renderLevels();
    syncConfigToCloud();
}

function deleteLevel(id) {
    if (!confirm(`Supprimer le niveau personnalisé ${id} ?`)) return;
    state.customLevels = state.customLevels.filter(l => l.id !== id);
    renderLevels();
    syncConfigToCloud();
}

function formatGoals(goals) {
    if (!goals) return '-';
    const map = { attieke: '🍚', poisson: '🐟', piment: '🌶️', oignon: '🧅', tomate: '🍅', alloco: '🍌', maggi: '🟨', huile: '🍾' };
    return Object.entries(goals).map(([k, v]) => `${map[k] || k} ${v}`).join(', ');
}

// ============================================================================
// SPONSORS & POP-UP ANNONCES
// ============================================================================
function renderAnnouncement() {
    const a = state.announcement || {};
    document.getElementById('announcement-toggle').checked = Boolean(a.enabled);
    document.getElementById('announcement-popup-toggle').checked = Boolean(a.asPopup);
    document.getElementById('announcement-target').value = a.target || 'all';
    document.getElementById('announcement-badge').value = a.badge || 'Événement';
    document.getElementById('announcement-title').value = a.title || 'Message du Chef Garbaman';
    document.getElementById('announcement-text').value = a.text || '';
}

function saveAnnouncementFromForm(forceNewBroadcast = false) {
    state.announcement = {
        enabled: document.getElementById('announcement-toggle').checked,
        asPopup: document.getElementById('announcement-popup-toggle').checked,
        target: document.getElementById('announcement-target').value,
        badge: document.getElementById('announcement-badge').value.trim() || 'Info',
        title: document.getElementById('announcement-title').value.trim() || 'Message du Chef',
        text: document.getElementById('announcement-text').value.trim(),
        sentAt: forceNewBroadcast ? Date.now() : (state.announcement?.sentAt || Date.now())
    };
}

function renderAds() {
    const tbody = document.getElementById('ads-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (!state.ads.length) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#94A3B8;padding:24px;">Aucun sponsor configuré.</td></tr>`;
        return;
    }

    state.ads.forEach(ad => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong style="color:#FFD700;">${escapeHtml(ad.partner)}</strong></td>
            <td>
                <div style="max-width:260px;font-size:0.85rem;">${escapeHtml(ad.text)}</div>
                ${ad.code ? `<div style="font-size:0.78rem;color:#10B981;font-weight:bold;">Code: ${escapeHtml(ad.code)}</div>` : ''}
            </td>
            <td><a href="${safeHref(ad.link)}" target="_blank" rel="noopener noreferrer" style="color:#38BDF8;">Ouvrir</a></td>
            <td><span class="badge">${escapeHtml((ad.targetPlatform || 'all').toUpperCase())}</span> • /${escapeHtml(ad.frequency || 3)} niv.</td>
            <td><span class="badge ${ad.enabled ? 'badge-active' : 'badge-inactive'}">${ad.enabled ? 'Actif' : 'Pause'}</span></td>
            <td>
                <button type="button" class="action-icon-btn" data-edit-ad="${escapeHtml(ad.id)}"><i class="fas fa-edit"></i></button>
                <button type="button" class="action-icon-btn" data-toggle-ad="${escapeHtml(ad.id)}"><i class="fas ${ad.enabled ? 'fa-pause' : 'fa-play'}"></i></button>
                <button type="button" class="action-icon-btn delete" data-del-ad="${escapeHtml(ad.id)}"><i class="fas fa-trash-alt"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    tbody.querySelectorAll('[data-edit-ad]').forEach(b => b.addEventListener('click', () => openAdModal(b.dataset.editAd)));
    tbody.querySelectorAll('[data-toggle-ad]').forEach(b => b.addEventListener('click', () => toggleAd(b.dataset.toggleAd)));
    tbody.querySelectorAll('[data-del-ad]').forEach(b => b.addEventListener('click', () => deleteAd(b.dataset.delAd)));
}

function openAdModal(adId = null) {
    document.getElementById('ad-form')?.reset();
    document.getElementById('ad-id').value = '';
    const existing = adId ? state.ads.find(a => a.id === adId) : null;
    if (existing) {
        document.getElementById('ad-modal-title').textContent = 'Modifier le Partenaire & Pop-up';
        document.getElementById('ad-id').value = existing.id;
        document.getElementById('ad-popup-title').value = existing.popupTitle || 'Partenaire Officiel Dabali 🇨🇮';
        document.getElementById('ad-cta-label').value = existing.ctaLabel || 'Visiter le Partenaire';
        document.getElementById('ad-countdown').value = existing.countdownSeconds || 5;
        document.getElementById('ad-partner').value = existing.partner;
        document.getElementById('ad-text').value = existing.text;
        document.getElementById('ad-link').value = existing.link;
        document.getElementById('ad-code').value = existing.code || '';
        document.getElementById('ad-frequency').value = existing.frequency || 3;
        document.getElementById('ad-target').value = existing.targetPlatform || 'all';
        document.getElementById('ad-enabled').checked = Boolean(existing.enabled);
    } else {
        document.getElementById('ad-modal-title').textContent = 'Nouveau Partenaire Publicitaire';
    }
    document.getElementById('ad-modal')?.classList.remove('hidden');
}

function handleAdSubmit(e) {
    e.preventDefault();
    const link = document.getElementById('ad-link').value.trim();
    if (!/^https?:\/\//i.test(link)) {
        showToast('Le lien doit commencer par https:// ou http://', 'error');
        return;
    }

    const id = document.getElementById('ad-id').value || `ad-${Date.now()}`;
    const adData = {
        id,
        popupTitle: document.getElementById('ad-popup-title').value.trim() || 'Partenaire Officiel Dabali 🇨🇮',
        ctaLabel: document.getElementById('ad-cta-label').value.trim() || 'Visiter le Partenaire',
        countdownSeconds: Math.min(15, Math.max(2, parseInt(document.getElementById('ad-countdown').value, 10) || 5)),
        partner: document.getElementById('ad-partner').value.trim(),
        text: document.getElementById('ad-text').value.trim(),
        link,
        code: document.getElementById('ad-code').value.trim().toUpperCase(),
        frequency: parseInt(document.getElementById('ad-frequency').value, 10) || 3,
        targetPlatform: document.getElementById('ad-target').value || 'all',
        enabled: document.getElementById('ad-enabled').checked
    };

    const idx = state.ads.findIndex(a => a.id === id);
    if (idx >= 0) state.ads[idx] = adData;
    else state.ads.push(adData);

    document.getElementById('ad-modal')?.classList.add('hidden');
    renderAds();
    renderSimulator();
    syncConfigToCloud();
}

function toggleAd(id) {
    const ad = state.ads.find(a => a.id === id);
    if (!ad) return;
    ad.enabled = !ad.enabled;
    renderAds();
    renderSimulator();
    syncConfigToCloud();
}

function deleteAd(id) {
    if (!confirm('Supprimer ce sponsor ?')) return;
    state.ads = state.ads.filter(a => a.id !== id);
    renderAds();
    renderSimulator();
    syncConfigToCloud();
}

function updateSimulatorFromInputs() {
    document.getElementById('preview-ad-partner').textContent = document.getElementById('ad-partner').value || 'Partenaire';
    document.getElementById('preview-ad-text').textContent = document.getElementById('ad-text').value || 'Texte sponsor...';
    document.getElementById('preview-ad-code').textContent = document.getElementById('ad-code').value || '-';
}

function renderSimulator() {
    const activeAd = state.ads.find(a => a.enabled);
    if (activeAd) {
        document.getElementById('preview-ad-partner').textContent = activeAd.partner;
        document.getElementById('preview-ad-text').textContent = activeAd.text;
        document.getElementById('preview-ad-code').textContent = activeAd.code || '-';
        document.getElementById('preview-ad-link').setAttribute('href', safeHref(activeAd.link));
    }
}

// ============================================================================
// STUDIO MUSIQUE EN DIRECT (PWA + APK) & EFFETS VFX NO-CODE
// ============================================================================
function renderStudioFx() {
    const vfx = state.vfx || {};
    const music = state.music || {};

    const intEl = document.getElementById('vfx-intensity');
    if (intEl) intEl.value = vfx.intensity || 'turbo';
    const themeEl = document.getElementById('vfx-theme');
    if (themeEl) themeEl.value = vfx.theme || 'classic';
    const voicesEl = document.getElementById('vfx-voices-toggle');
    if (voicesEl) voicesEl.checked = vfx.voicesEnabled !== false;
    const djembeEl = document.getElementById('vfx-djembe-toggle');
    if (djembeEl) djembeEl.checked = vfx.djembeEnabled !== false;
    const lottieEl = document.getElementById('vfx-lottie-toggle');
    if (lottieEl) lottieEl.checked = vfx.lottieEnabled !== false;

    const musicToggle = document.getElementById('music-global-toggle');
    if (musicToggle) musicToggle.checked = music.enabled !== false;

    const disabledSet = new Set(Array.isArray(music.disabledBuiltIns) ? music.disabledBuiltIns : []);
    const customTracks = Array.isArray(music.customTracks) ? music.customTracks : [];

    // Remplir le sélecteur de piste vedette
    const featSelect = document.getElementById('music-featured-select');
    if (featSelect) {
        const allOptions = [
            `<option value="">Aléatoire (toutes les pistes actives)</option>`,
            ...BUILTIN_TRACKS.map(t => `<option value="${escapeHtml(t.src)}">${escapeHtml(t.label)}</option>`),
            ...customTracks.map(t => `<option value="${escapeHtml(t.url)}">🌐 ${escapeHtml(t.title)}</option>`)
        ];
        featSelect.innerHTML = allOptions.join('');
        featSelect.value = music.featuredTrack || '';
    }

    // Checklist des 7 pistes embarquées
    const builtInBox = document.getElementById('builtin-tracks-list');
    if (builtInBox) {
        builtInBox.innerHTML = BUILTIN_TRACKS.map(t => `
            <label style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;border-radius:10px;background:rgba(15,23,42,0.55);margin-bottom:6px;font-size:0.86rem;cursor:pointer;">
                <span>🎵 ${escapeHtml(t.label)}</span>
                <input type="checkbox" class="builtin-track-cb" value="${escapeHtml(t.src)}" ${disabledSet.has(t.src) ? '' : 'checked'}>
            </label>
        `).join('');
    }

    // Liste des pistes distantes (HTTPS MP3)
    const customBox = document.getElementById('custom-tracks-list');
    if (customBox) {
        if (!customTracks.length) {
            customBox.innerHTML = `<div style="font-size:0.82rem;color:#94A3B8;">Aucune piste MP3 distante ajoutée. Ajoute un lien HTTPS (.mp3) pour pousser un nouveau son sur PWA &amp; Android !</div>`;
        } else {
            customBox.innerHTML = customTracks.map(t => `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:10px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.3);margin-bottom:6px;">
                    <div style="overflow:hidden;">
                        <strong style="color:#34D399;font-size:0.86rem;">🌐 ${escapeHtml(t.title)}</strong>
                        <div style="font-size:0.74rem;color:#94A3B8;text-overflow:ellipsis;overflow:hidden;white-space:nowrap;max-width:250px;">${escapeHtml(t.url)}</div>
                    </div>
                    <button type="button" class="action-icon-btn delete" data-del-track="${escapeHtml(t.id)}" title="Retirer"><i class="fas fa-trash-alt"></i></button>
                </div>
            `).join('');
            customBox.querySelectorAll('[data-del-track]').forEach(btn => {
                btn.addEventListener('click', () => {
                    state.music.customTracks = (state.music.customTracks || []).filter(tr => tr.id !== btn.dataset.delTrack);
                    renderStudioFx();
                    syncConfigToCloud();
                });
            });
        }
    }
}

function saveStudioFxFromForm() {
    const disabledBuiltIns = [];
    document.querySelectorAll('.builtin-track-cb').forEach(cb => {
        if (!cb.checked) disabledBuiltIns.push(cb.value);
    });
    state.music = {
        enabled: document.getElementById('music-global-toggle')?.checked !== false,
        featuredTrack: document.getElementById('music-featured-select')?.value || '',
        disabledBuiltIns,
        customTracks: Array.isArray(state.music?.customTracks) ? state.music.customTracks : []
    };
    state.vfx = {
        intensity: document.getElementById('vfx-intensity')?.value || 'turbo',
        theme: document.getElementById('vfx-theme')?.value || 'classic',
        voicesEnabled: document.getElementById('vfx-voices-toggle')?.checked !== false,
        djembeEnabled: document.getElementById('vfx-djembe-toggle')?.checked !== false,
        lottieEnabled: document.getElementById('vfx-lottie-toggle')?.checked !== false
    };
}

function handleAddCustomTrack() {
    const titleEl = document.getElementById('custom-track-title');
    const urlEl = document.getElementById('custom-track-url');
    const title = (titleEl?.value || '').trim();
    const url = (urlEl?.value || '').trim();
    if (!title || !/^https?:\/\//i.test(url)) {
        showToast('Saisis un titre et une URL audio valide (https://...mp3).', 'error');
        return;
    }
    if (!state.music) state.music = { enabled: true, featuredTrack: '', disabledBuiltIns: [], customTracks: [] };
    if (!Array.isArray(state.music.customTracks)) state.music.customTracks = [];
    state.music.customTracks.push({ id: `track-${Date.now()}`, title, url, enabled: true });
    if (titleEl) titleEl.value = '';
    if (urlEl) urlEl.value = '';
    saveStudioFxFromForm();
    renderStudioFx();
    syncConfigToCloud();
}

async function syncConfigToCloud(forceNewBroadcast = false) {
    saveAnnouncementFromForm(forceNewBroadcast);
    saveStudioFxFromForm();
    const btn = document.getElementById('sync-now-btn');
    if (btn) btn.disabled = true;
    try {
        const res = await apiFetch('/api/game-config', {
            method: 'POST',
            body: JSON.stringify(state)
        });
        const data = await res.json();
        if (res.ok) {
            const annEl = document.getElementById('stat-announcement-status');
            if (annEl) annEl.textContent = `Pop-up: ${state.announcement?.enabled ? 'Active' : 'Off'}`;
            showToast(
                forceNewBroadcast
                    ? 'Notification publiée ! Les joueurs PWA & APK la reçoivent en direct.'
                    : (data.message || 'Publié en direct sur PWA & APK !'),
                'success'
            );
        } else {
            showToast(data.error || 'Erreur de publication.', 'error');
        }
    } catch (e) {
        showToast('Erreur réseau : ' + e.message, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

// ============================================================================
// CODES PROMO DYNAMIQUES
// ============================================================================
function renderPromos() {
    const tbody = document.getElementById('promos-table-body');
    if (!tbody) return;
    if (!allPromos.length) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:24px;color:#94A3B8;">Aucun code promo créé.</td></tr>`;
        return;
    }

    const rewardLabels = {
        boosters: 'Pack Boosters',
        super_combo: 'Super-Combos',
        extra_moves: 'Coups bonus',
        unlock_level: 'Niveau bonus'
    };

    tbody.innerHTML = allPromos.map(p => `
        <tr>
            <td><code style="color:#FFD700;font-weight:800;font-size:0.95rem;">${escapeHtml(p.code)}</code></td>
            <td>+${escapeHtml(p.reward_value)} ${escapeHtml(rewardLabels[p.reward_type] || p.reward_type)}</td>
            <td style="max-width:260px;">${escapeHtml(p.message)}</td>
            <td><strong>${escapeHtml(p.current_uses || 0)}</strong> / ${escapeHtml(p.max_uses)}</td>
            <td>${p.expires_at ? escapeHtml(new Date(p.expires_at).toLocaleDateString('fr-FR')) : 'Sans limite'}</td>
            <td><button type="button" class="action-icon-btn delete" data-del-promo="${escapeHtml(p.id)}"><i class="fas fa-trash-alt"></i></button></td>
        </tr>
    `).join('');

    tbody.querySelectorAll('[data-del-promo]').forEach(btn => {
        btn.addEventListener('click', async () => {
            if (!confirm('Supprimer ce code promo ?')) return;
            const res = await apiFetch(`/api/promo?id=${encodeURIComponent(btn.dataset.delPromo)}`, { method: 'DELETE' });
            if (res.ok) {
                showToast('Code promo supprimé.', 'info');
                refreshAllData(false);
            }
        });
    });
}

async function handlePromoSubmit(e) {
    e.preventDefault();
    const payload = {
        code: document.getElementById('promo-code').value.trim().toUpperCase(),
        rewardType: document.getElementById('promo-reward-type').value,
        rewardValue: parseInt(document.getElementById('promo-reward-value').value, 10) || 2,
        maxUses: parseInt(document.getElementById('promo-max-uses').value, 10) || 100,
        expiresAt: document.getElementById('promo-expires').value || null,
        message: document.getElementById('promo-message').value.trim()
    };

    const res = await apiFetch('/api/promo', { method: 'POST', body: JSON.stringify(payload) });
    const data = await res.json();
    if (res.ok) {
        document.getElementById('promo-modal')?.classList.add('hidden');
        showToast(`Code ${payload.code} activé en direct !`, 'success');
        refreshAllData(false);
    } else {
        showToast(data.error || 'Erreur création code promo.', 'error');
    }
}

// ============================================================================
// AVIS, SUGGESTIONS & BUGS
// ============================================================================
function updateFeedbackCounters() {
    document.getElementById('count-all').textContent = String(allFeedbacks.length);
    document.getElementById('count-avis').textContent = String(allFeedbacks.filter(f => f.category === 'avis').length);
    document.getElementById('count-suggestion').textContent = String(allFeedbacks.filter(f => f.category === 'suggestion').length);
    document.getElementById('count-bug').textContent = String(allFeedbacks.filter(f => f.category === 'bug').length);
}

function renderFeedbacks() {
    const tbody = document.getElementById('feedbacks-tbody');
    if (!tbody) return;
    const filtered = currentFbFilter === 'all' ? allFeedbacks : allFeedbacks.filter(f => f.category === currentFbFilter);

    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:28px;color:#94A3B8;">Aucun retour dans cette catégorie.</td></tr>`;
        return;
    }

    const catBadges = {
        avis: '<span class="category-tag avis">⭐ Avis</span>',
        suggestion: '<span class="category-tag suggestion">💡 Idée</span>',
        bug: '<span class="category-tag bug">🐛 Bug</span>'
    };

    tbody.innerHTML = filtered.map(f => {
        const rating = Math.min(5, Math.max(1, parseInt(f.rating, 10) || 5));
        const stars = '★'.repeat(rating) + '☆'.repeat(5 - rating);
        const dateStr = f.created_at ? new Date(f.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-';
        const isDone = f.status === 'traité';
        return `
            <tr>
                <td style="white-space:nowrap;font-size:0.8rem;color:#94A3B8;">${escapeHtml(dateStr)}</td>
                <td><strong>${escapeHtml(f.player_name || 'Anonyme')}</strong></td>
                <td><span class="badge">${escapeHtml((f.platform || 'pwa').toUpperCase())}</span> Niv.${escapeHtml(f.level || f.level_reached || 1)}</td>
                <td><span class="star-rating-display">${stars}</span></td>
                <td>${catBadges[f.category] || escapeHtml(f.category)}</td>
                <td style="max-width:280px;word-break:break-word;">${escapeHtml(f.message)}</td>
                <td><span class="status-badge ${isDone ? 'traité' : 'nouveau'}">${isDone ? 'Traité ✅' : 'Nouveau'}</span></td>
                <td style="white-space:nowrap;">
                    ${!isDone ? `<button type="button" class="btn-action-sm btn-treat" data-treat-fb="${escapeHtml(f.id)}">Traiter</button>` : ''}
                    ${currentUserRole === 'admin' ? `<button type="button" class="btn-action-sm btn-del" data-del-fb="${escapeHtml(f.id)}"><i class="fas fa-trash"></i></button>` : ''}
                </td>
            </tr>
        `;
    }).join('');

    tbody.querySelectorAll('[data-treat-fb]').forEach(b => b.addEventListener('click', () => treatFeedback(b.dataset.treatFb)));
    tbody.querySelectorAll('[data-del-fb]').forEach(b => b.addEventListener('click', () => deleteFeedback(b.dataset.delFb)));
}

async function treatFeedback(id) {
    const res = await apiFetch('/api/feedback', { method: 'PATCH', body: JSON.stringify({ id, status: 'traité' }) });
    if (res.ok) {
        showToast('Avis marqué comme traité !', 'success');
        refreshAllData(false);
    }
}

async function deleteFeedback(id) {
    if (!confirm('Supprimer définitivement cet avis ?')) return;
    const res = await apiFetch(`/api/feedback?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
        showToast('Avis supprimé.', 'info');
        refreshAllData(false);
    }
}

// ============================================================================
// SONDAGES JOUEURS (CLAIR & VISUEL AVEC POURCENTAGES)
// ============================================================================
function renderPolls() {
    const container = document.getElementById('polls-list');
    if (!container) return;

    if (!allPolls.length) {
        container.innerHTML = `<div class="card"><div class="card-body" style="text-align:center;color:#94A3B8;">Aucun sondage pour le moment. Cliquez sur « Nouveau Sondage » pour consulter vos joueurs !</div></div>`;
        return;
    }

    container.innerHTML = allPolls.map(poll => `
        <div class="card poll-admin-card">
            <div class="card-header flex-between">
                <div>
                    <span class="badge ${poll.active ? 'badge-green' : 'badge-inactive'}">${poll.active ? 'En direct dans le jeu' : 'Clôturé'}</span>
                    <span class="badge" style="margin-left:6px;">${escapeHtml((poll.target_platform || 'all').toUpperCase())}</span>
                </div>
                <div>
                    <button type="button" class="action-icon-btn" data-toggle-poll="${escapeHtml(poll.id)}" data-active="${poll.active ? '1' : '0'}" title="Activer/Clôturer">
                        <i class="fas ${poll.active ? 'fa-pause' : 'fa-play'}"></i>
                    </button>
                    ${currentUserRole === 'admin' ? `<button type="button" class="action-icon-btn delete" data-del-poll="${escapeHtml(poll.id)}" title="Supprimer">
                        <i class="fas fa-trash-alt"></i>
                    </button>` : ''}
                </div>
            </div>
            <div class="card-body">
                <h4 style="margin-bottom:14px;color:#FFD700;">${escapeHtml(poll.question)}</h4>
                <div class="poll-bars">
                    ${(poll.results || []).map(r => `
                        <div class="poll-bar-row">
                            <div class="poll-bar-meta">
                                <span>${escapeHtml(r.label)}</span>
                                <strong>${r.percent}% (${r.count})</strong>
                            </div>
                            <div class="poll-bar-track">
                                <div class="poll-bar-fill" style="width:${r.percent}%;"></div>
                            </div>
                        </div>
                    `).join('')}
                </div>
                <div style="margin-top:12px;font-size:0.82rem;color:#94A3B8;">Total : <strong>${poll.totalVotes || 0} vote(s)</strong></div>
            </div>
        </div>
    `).join('');

    container.querySelectorAll('[data-toggle-poll]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const nextActive = btn.dataset.active !== '1';
            const res = await apiFetch('/api/polls', {
                method: 'PATCH',
                body: JSON.stringify({ id: btn.dataset.togglePoll, active: nextActive })
            });
            if (res.ok) {
                showToast(nextActive ? 'Sondage activé en jeu !' : 'Sondage clôturé.', 'info');
                refreshAllData(false);
            }
        });
    });

    container.querySelectorAll('[data-del-poll]').forEach(btn => {
        btn.addEventListener('click', async () => {
            if (!confirm('Supprimer ce sondage et ses votes ?')) return;
            const res = await apiFetch(`/api/polls?id=${encodeURIComponent(btn.dataset.delPoll)}`, { method: 'DELETE' });
            if (res.ok) {
                showToast('Sondage supprimé.', 'info');
                refreshAllData(false);
            }
        });
    });
}

async function handlePollSubmit(e) {
    e.preventDefault();
    const question = document.getElementById('poll-question').value.trim();
    const options = Array.from(document.querySelectorAll('.poll-opt-input'))
        .map(el => el.value.trim())
        .filter(Boolean);
    const targetPlatform = document.getElementById('poll-target').value || 'all';

    if (options.length < 2) {
        showToast('Saisis au moins 2 choix de réponse !', 'error');
        return;
    }

    const res = await apiFetch('/api/polls', {
        method: 'POST',
        body: JSON.stringify({ question, options, targetPlatform, active: true })
    });
    const data = await res.json();
    if (res.ok) {
        document.getElementById('poll-modal')?.classList.add('hidden');
        showToast('Sondage publié dans le jeu !', 'success');
        refreshAllData(false);
    } else {
        showToast(data.error || 'Erreur création sondage.', 'error');
    }
}

async function testApiConnection() {
    try {
        const res = await apiFetch('/api/game-config');
        const data = await res.json();
        showToast(`API OK (source: ${data.source || 'local'}, v${data.version || '3.0'})`, 'success');
    } catch (e) {
        showToast('Erreur API : ' + e.message, 'error');
    }
}
