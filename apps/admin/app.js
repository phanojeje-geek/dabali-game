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

let state = {
    version: '3.0.0',
    announcement: {
        enabled: true,
        badge: 'Événement',
        title: 'Bienvenue sur Dabali Game !',
        text: 'Nouveau tournoi du Garbaman ouvert à Abidjan !',
        target: 'all',
        asPopup: false
    },
    ads: [],
    customLevels: []
};

let allFeedbacks = [];
let allPolls = [];
let allPromos = [];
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
            enterDashboard();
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

function enterDashboard() {
    document.getElementById('login-modal')?.classList.add('hidden');
    document.getElementById('dashboard-app')?.classList.remove('hidden');
    refreshAllData(false);
    if (liveRefreshInterval) clearInterval(liveRefreshInterval);
    liveRefreshInterval = setInterval(() => refreshAllData(false), 30000);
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
                enterDashboard();
                showToast('Connexion sécurisée réussie !', 'success');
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

    // Navigation
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    document.querySelectorAll('[data-go-tab]').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.goTab));
    });

    // Close modals
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.getElementById(btn.dataset.closeModal)?.classList.add('hidden');
        });
    });

    // Topbar actions
    document.getElementById('sync-now-btn')?.addEventListener('click', syncConfigToCloud);
    document.getElementById('refresh-all-btn')?.addEventListener('click', () => refreshAllData(true));

    // Sponsors & Announcement
    document.getElementById('btn-open-ad-modal')?.addEventListener('click', () => openAdModal());
    document.getElementById('ad-form')?.addEventListener('submit', handleAdSubmit);
    document.getElementById('btn-save-announcement')?.addEventListener('click', () => {
        saveAnnouncementFromForm();
        syncConfigToCloud();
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

    // Settings
    document.getElementById('btn-test-api')?.addEventListener('click', testApiConnection);
    document.getElementById('btn-show-sql')?.addEventListener('click', () => {
        document.getElementById('sql-modal')?.classList.remove('hidden');
    });

    // Smart game URL for local dev vs prod
    const openGameLink = document.getElementById('open-game-link');
    if (openGameLink && (location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.hostname.endsWith('.localhost'))) {
        openGameLink.setAttribute('href', 'http://game.localhost:3002/');
    }
}

function switchTab(tabId) {
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    document.querySelector(`.sidebar-nav .nav-item[data-tab="${tabId}"]`)?.classList.add('active');
    document.getElementById(tabId)?.classList.add('active');

    const titles = {
        'tab-overview': "Vue d'ensemble",
        'tab-levels': 'Niveaux No-Code (Grille 8×8)',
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
async function refreshAllData(manual = false) {
    try {
        const [cfgRes, statsRes, hbRes, fbRes, pollsRes, promosRes] = await Promise.all([
            apiFetch('/api/game-config'),
            apiFetch('/api/stats'),
            apiFetch('/api/heartbeat'),
            apiFetch('/api/feedback'),
            apiFetch('/api/polls'),
            apiFetch('/api/promo')
        ]);

        if (cfgRes.ok) {
            const cfg = await cfgRes.json();
            if (cfg) {
                state = {
                    version: cfg.version || '3.0.0',
                    announcement: cfg.announcement || state.announcement,
                    ads: Array.isArray(cfg.ads) ? cfg.ads : [],
                    customLevels: Array.isArray(cfg.customLevels) ? cfg.customLevels : []
                };
            }
            renderAds();
            renderLevels();
            renderAnnouncement();
            renderSimulator();
        }

        if (statsRes.ok) {
            const statsData = await statsRes.json();
            renderGlobalStats(statsData);
        }

        if (hbRes.ok) {
            const hbData = await hbRes.json();
            renderLiveSessions(hbData.sessions || [], hbData.onlineCount || 0);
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
    if (splitEl) splitEl.textContent = `PWA: ${s.platforms?.pwa || 0} • APK: ${s.platforms?.apk || 0}`;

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
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:22px; color:#94A3B8;">Aucun joueur actif dans les 3 dernières minutes.</td></tr>`;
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

function saveAnnouncementFromForm() {
    state.announcement = {
        enabled: document.getElementById('announcement-toggle').checked,
        asPopup: document.getElementById('announcement-popup-toggle').checked,
        target: document.getElementById('announcement-target').value,
        badge: document.getElementById('announcement-badge').value.trim() || 'Info',
        title: document.getElementById('announcement-title').value.trim() || 'Message du Chef',
        text: document.getElementById('announcement-text').value.trim()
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
        document.getElementById('ad-modal-title').textContent = 'Modifier le Partenaire';
        document.getElementById('ad-id').value = existing.id;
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

async function syncConfigToCloud() {
    saveAnnouncementFromForm();
    const btn = document.getElementById('sync-now-btn');
    if (btn) btn.disabled = true;
    try {
        const res = await apiFetch('/api/game-config', {
            method: 'POST',
            body: JSON.stringify(state)
        });
        const data = await res.json();
        if (res.ok) {
            showToast(data.message || 'Publié en direct sur PWA & APK !', 'success');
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
                    <button type="button" class="btn-action-sm btn-del" data-del-fb="${escapeHtml(f.id)}"><i class="fas fa-trash"></i></button>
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
                    <button type="button" class="action-icon-btn delete" data-del-poll="${escapeHtml(poll.id)}" title="Supprimer">
                        <i class="fas fa-trash-alt"></i>
                    </button>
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
