// ============================================================================
// DABALI GAME v10.0 — MOTEUR DUEL 1v1 EN LIGNE LIVE (WHATSAPP)
// - Même grille 8x8 garantie par PRNG déterministe (seed partagé)
// - Lobby WhatsApp + Code DAB-XXXX + Mode Entraînement vs Bot Chef Koffi 🤖
// - Décompte 3-2-1 synchronisé + HUD Live 1v1 + Envoi de Malus 🧊/📦 sur Combo
// - Reconnexion automatique au retour de WhatsApp (visibilitychange)
// ============================================================================
(function () {
    'use strict';

    const SYNC_INTERVAL_MS = 1500;
    let apiBridge = null;
    let activeDuel = null; // { mode: 'online'|'bot', code, playerToken, role, seed, durationSec, myName, oppName, oppScore, oppComboMax, myComboMax, pendingOutgoingAttack, syncTimer, botTimer, matchTimer, remainingSec, finished, started }
    let lobbyOverlay = null;
    let hudEl = null;
    let resultOverlay = null;
    let countdownOverlay = null;
    let lobbyPollTimer = null;
    let currentRng = null;

    // PRNG déterministe Mulberry32 pour garantir la MÊME grille 8x8 aux 2 joueurs
    function createSeededRng(seed) {
        let a = (Number(seed) >>> 0) || 123456789;
        return function nextRand() {
            a |= 0;
            a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function escapeHtmlSafe(str) {
        return String(str || '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
    }

    function getApiEndpoint(path) {
        if (apiBridge && typeof apiBridge.getApiUrl === 'function') return apiBridge.getApiUrl(path);
        return `https://api.dabaligame.fun${path}`;
    }

    function getMyName() {
        const raw = (apiBridge && typeof apiBridge.getPlayerName === 'function' ? apiBridge.getPlayerName() : '') || '';
        const clean = String(raw).trim();
        return clean && clean !== 'Joueur' ? clean.slice(0, 24) : 'Chef Dabali';
    }

    function clearAllTimers() {
        if (lobbyPollTimer) { clearInterval(lobbyPollTimer); lobbyPollTimer = null; }
        if (activeDuel) {
            if (activeDuel.syncTimer) { clearInterval(activeDuel.syncTimer); activeDuel.syncTimer = null; }
            if (activeDuel.botTimer) { clearInterval(activeDuel.botTimer); activeDuel.botTimer = null; }
            if (activeDuel.matchTimer) { clearInterval(activeDuel.matchTimer); activeDuel.matchTimer = null; }
        }
    }

    function removeOverlay(el) {
        if (el && el.parentNode) el.remove();
    }

    function cleanupDuel() {
        clearAllTimers();
        removeOverlay(hudEl); hudEl = null;
        removeOverlay(countdownOverlay); countdownOverlay = null;
        removeOverlay(resultOverlay); resultOverlay = null;
        currentRng = null;
        activeDuel = null;
    }

    function isDuelActive() {
        return Boolean(activeDuel && activeDuel.started && !activeDuel.finished);
    }

    function nextGridRandom() {
        return currentRng ? currentRng() : Math.random();
    }

    function buildWhatsAppShareUrl(code, hostName) {
        const url = `https://game.dabaligame.fun/?duel=${encodeURIComponent(code)}`;
        const text = `⚔️🔥 ${hostName} te défie EN DIRECT sur DABALI GAME 🇨🇮 !\nMême grille, 90 secondes, malus sur les combos !\nClique ici pour rejoindre le duel 👉 ${url}\n(Code APK : ${code})`;
        return `https://wa.me/?text=${encodeURIComponent(text)}`;
    }

    async function apiPostDuel(payload) {
        const res = await fetch(getApiEndpoint('/api/duel'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `Erreur réseau (${res.status})`);
        return data;
    }

    async function apiGetDuel(code) {
        const res = await fetch(getApiEndpoint(`/api/duel?code=${encodeURIComponent(code)}`));
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Salle introuvable');
        return data;
    }

    function closeLobby() {
        if (lobbyPollTimer) { clearInterval(lobbyPollTimer); lobbyPollTimer = null; }
        removeOverlay(lobbyOverlay);
        lobbyOverlay = null;
    }

    // =========================================================================
    // 1. LOBBY DUEL 1v1 LIVE (CRÉER + WHATSAPP / REJOINDRE CODE / BOT CHEF KOFFI)
    // =========================================================================
    function openLobby(prefillCode = '') {
        closeLobby();
        if (apiBridge && typeof apiBridge.closeDrawer === 'function') apiBridge.closeDrawer();

        const overlay = document.createElement('div');
        overlay.id = 'duel-lobby-overlay';
        overlay.className = 'modal-overlay active duel-lobby-overlay';
        overlay.innerHTML = `
            <div class="modal-card duel-modal-card">
                <button type="button" class="modal-close-btn" id="duel-lobby-close" aria-label="Fermer">&times;</button>
                <div class="duel-badge-top">⚔️ MODE DUEL 1v1 EN LIGNE LIVE</div>
                <h3 class="duel-title">Défie un ami en direct !</h3>
                <p class="duel-subtitle">Même grille 8×8, 90s chrono, tes Combos ×3 envoient des 🧊/📦 chez ton adversaire !</p>

                <div class="duel-tabs">
                    <button type="button" class="duel-tab-btn ${prefillCode ? '' : 'active'}" id="duel-tab-create">🔥 Créer un Duel</button>
                    <button type="button" class="duel-tab-btn ${prefillCode ? 'active' : ''}" id="duel-tab-join">🔑 Rejoindre (Code)</button>
                </div>

                <div id="duel-panel-create" class="duel-panel ${prefillCode ? 'hidden' : ''}">
                    <div id="duel-create-idle">
                        <button type="button" class="duel-primary-btn" id="duel-btn-create-room">⚔️ Créer ma Salle 1v1</button>
                    </div>
                    <div id="duel-create-waiting" class="hidden">
                        <div class="duel-code-box">
                            <span class="duel-code-label">CODE DE TA SALLE</span>
                            <strong class="duel-code-val" id="duel-room-code">DAB-XXXX</strong>
                        </div>
                        <a href="#" target="_blank" rel="noopener noreferrer" class="duel-wa-btn" id="duel-wa-share-link">
                            📲 Envoyer le défi sur WhatsApp
                        </a>
                        <button type="button" class="duel-secondary-btn" id="duel-copy-link-btn">📋 Copier le lien / code</button>
                        <div class="duel-waiting-pulse" id="duel-waiting-status">⏳ En attente que ton ami clique sur le lien...</div>
                    </div>
                </div>

                <div id="duel-panel-join" class="duel-panel ${prefillCode ? '' : 'hidden'}">
                    <label class="duel-input-label" for="duel-join-input">Entre le code du duel (ex. DAB-4829) :</label>
                    <input type="text" id="duel-join-input" class="duel-code-input" maxlength="10" placeholder="DAB-4829" value="${escapeHtmlSafe(prefillCode)}">
                    <button type="button" class="duel-primary-btn" id="duel-btn-join-room">⚡ Rejoindre le Match Live</button>
                </div>

                <div id="duel-lobby-msg" class="duel-lobby-msg hidden"></div>

                <div class="duel-bot-divider"><span>ou teste tout de suite</span></div>
                <button type="button" class="duel-bot-btn" id="duel-btn-vs-bot">
                    🤖 S'entraîner en Live vs Bot Chef Koffi
                </button>
            </div>
        `;
        document.body.appendChild(overlay);
        lobbyOverlay = overlay;

        const msgEl = overlay.querySelector('#duel-lobby-msg');
        const showMsg = (txt, isErr = false) => {
            if (!msgEl) return;
            msgEl.textContent = txt;
            msgEl.className = `duel-lobby-msg ${isErr ? 'is-err' : 'is-ok'}`;
            msgEl.classList.remove('hidden');
        };

        const tabCreate = overlay.querySelector('#duel-tab-create');
        const tabJoin = overlay.querySelector('#duel-tab-join');
        const panelCreate = overlay.querySelector('#duel-panel-create');
        const panelJoin = overlay.querySelector('#duel-panel-join');

        tabCreate?.addEventListener('click', () => {
            tabCreate.classList.add('active'); tabJoin?.classList.remove('active');
            panelCreate?.classList.remove('hidden'); panelJoin?.classList.add('hidden');
            msgEl?.classList.add('hidden');
        });
        tabJoin?.addEventListener('click', () => {
            tabJoin.classList.add('active'); tabCreate?.classList.remove('active');
            panelJoin?.classList.remove('hidden'); panelCreate?.classList.add('hidden');
            msgEl?.classList.add('hidden');
        });

        let createdCode = null;
        let createdToken = null;

        overlay.querySelector('#duel-lobby-close')?.addEventListener('click', () => {
            if (createdCode && createdToken) {
                apiPostDuel({ action: 'cancel', code: createdCode, playerToken: createdToken }).catch(() => {});
            }
            closeLobby();
        });

        // Créer une salle 1v1 Live
        overlay.querySelector('#duel-btn-create-room')?.addEventListener('click', async () => {
            const btn = overlay.querySelector('#duel-btn-create-room');
            if (btn) { btn.disabled = true; btn.textContent = 'Création de la salle...'; }
            try {
                const myName = getMyName();
                const data = await apiPostDuel({ action: 'create', playerName: myName, durationSec: 90 });
                createdCode = data.duel.code;
                createdToken = data.playerToken;

                overlay.querySelector('#duel-create-idle')?.classList.add('hidden');
                overlay.querySelector('#duel-create-waiting')?.classList.remove('hidden');
                const codeEl = overlay.querySelector('#duel-room-code');
                if (codeEl) codeEl.textContent = createdCode;
                const waEl = overlay.querySelector('#duel-wa-share-link');
                if (waEl) waEl.setAttribute('href', buildWhatsAppShareUrl(createdCode, myName));

                overlay.querySelector('#duel-copy-link-btn')?.addEventListener('click', () => {
                    const shareLink = `https://game.dabaligame.fun/?duel=${encodeURIComponent(createdCode)}`;
                    if (navigator.clipboard && navigator.clipboard.writeText) {
                        navigator.clipboard.writeText(shareLink).then(() => showMsg(`Lien copié (${createdCode}) ! Colle-le sur WhatsApp.`)).catch(() => showMsg(`Code : ${createdCode}`));
                    } else {
                        showMsg(`Code de ta salle : ${createdCode}`);
                    }
                });

                // Polling de présence jusqu'à l'arrivée de l'ami (se relance aussi dès le retour de WhatsApp !)
                const checkGuestJoined = async () => {
                    if (!createdCode || !createdToken || !lobbyOverlay) return;
                    try {
                        const syncData = await apiPostDuel({ action: 'sync', code: createdCode, playerToken: createdToken, score: 0, comboMax: 0 });
                        if (syncData.duel && syncData.duel.status === 'playing' && syncData.duel.guestName) {
                            closeLobby();
                            launchSyncedMatch({
                                mode: 'online',
                                code: createdCode,
                                playerToken: createdToken,
                                role: 'host',
                                seed: syncData.duel.seed,
                                durationSec: syncData.duel.durationSec || 90,
                                myName,
                                oppName: syncData.duel.guestName,
                                countdownMs: syncData.duel.countdownMs || 3000
                            });
                        }
                    } catch (_) {}
                };
                lobbyPollTimer = setInterval(checkGuestJoined, SYNC_INTERVAL_MS);
            } catch (err) {
                showMsg(err.message || 'Impossible de créer la salle (vérifie ta connexion).', true);
                if (btn) { btn.disabled = false; btn.textContent = '⚔️ Créer ma Salle 1v1'; }
            }
        });

        // Rejoindre une salle existante
        const doJoin = async () => {
            const input = overlay.querySelector('#duel-join-input');
            const btn = overlay.querySelector('#duel-btn-join-room');
            const rawCode = (input ? input.value : '').trim().toUpperCase();
            if (!rawCode) { showMsg('Entre le code du duel (ex. DAB-4829).', true); return; }
            if (btn) { btn.disabled = true; btn.textContent = 'Connexion au duel...'; }
            try {
                const myName = getMyName();
                const data = await apiPostDuel({ action: 'join', code: rawCode, playerName: myName });
                closeLobby();
                launchSyncedMatch({
                    mode: 'online',
                    code: data.duel.code,
                    playerToken: data.playerToken,
                    role: 'guest',
                    seed: data.duel.seed,
                    durationSec: data.duel.durationSec || 90,
                    myName,
                    oppName: data.duel.hostName || 'Chef Hôte',
                    countdownMs: data.duel.countdownMs || 3000
                });
            } catch (err) {
                showMsg(err.message || 'Code introuvable ou duel déjà commencé.', true);
                if (btn) { btn.disabled = false; btn.textContent = '⚡ Rejoindre le Match Live'; }
            }
        };
        overlay.querySelector('#duel-btn-join-room')?.addEventListener('click', doJoin);

        // Mode Entraînement Live vs Bot Chef Koffi 🤖 (fonctionne même hors-ligne !)
        overlay.querySelector('#duel-btn-vs-bot')?.addEventListener('click', () => {
            closeLobby();
            launchSyncedMatch({
                mode: 'bot',
                code: 'BOT-LIVE',
                playerToken: 'bot-local',
                role: 'host',
                seed: Math.floor(100000 + Math.random() * 899999),
                durationSec: 90,
                myName: getMyName(),
                oppName: 'Chef Koffi 🤖',
                countdownMs: 3000
            });
        });

        // Si un code vient de l'URL (?duel=DAB-XXXX), pré-afficher qui t'invite !
        if (prefillCode) {
            apiGetDuel(prefillCode).then(d => {
                if (d && d.duel && d.duel.hostName) {
                    showMsg(`🔥 ${d.duel.hostName} t'attend dans la salle ${d.duel.code} ! Clique sur Rejoindre.`);
                }
            }).catch(() => {});
        }
    }

    // =========================================================================
    // 2. DÉCOMPTE SYNCHRONISÉ 3-2-1 + LANCEMENT DU MATCH LIVE 1v1
    // =========================================================================
    function launchSyncedMatch(cfg) {
        cleanupDuel();
        currentRng = createSeededRng(cfg.seed);
        activeDuel = {
            mode: cfg.mode,
            code: cfg.code,
            playerToken: cfg.playerToken,
            role: cfg.role,
            seed: cfg.seed,
            durationSec: cfg.durationSec || 90,
            remainingSec: cfg.durationSec || 90,
            myName: cfg.myName,
            oppName: cfg.oppName,
            myScore: 0,
            oppScore: 0,
            myComboMax: 0,
            oppComboMax: 0,
            pendingOutgoingAttack: null,
            started: false,
            finished: false,
            syncTimer: null,
            botTimer: null,
            matchTimer: null
        };

        // Décompte visuel 3 -> 2 -> 1 -> DABALI !
        const cd = document.createElement('div');
        cd.id = 'duel-countdown-overlay';
        cd.className = 'duel-countdown-overlay';
        cd.innerHTML = `
            <div class="duel-cd-card">
                <div class="duel-cd-versus">${escapeHtmlSafe(activeDuel.myName)} <span>⚔️</span> ${escapeHtmlSafe(activeDuel.oppName)}</div>
                <div class="duel-cd-num" id="duel-cd-num">3</div>
                <div class="duel-cd-hint">Même grille 8×8 • Combos ×3 = Malus 🧊/📦 !</div>
            </div>
        `;
        document.body.appendChild(cd);
        countdownOverlay = cd;

        let step = 3;
        const numEl = cd.querySelector('#duel-cd-num');
        const tickCd = () => {
            if (!activeDuel || !countdownOverlay) return;
            if (step > 0) {
                if (numEl) numEl.textContent = String(step);
                try { if (window.DabaliAudioPro) window.DabaliAudioPro.playDjembe('tone', 0, 0.8); } catch (_) {}
                step--;
                setTimeout(tickCd, 850);
            } else {
                if (numEl) numEl.textContent = 'DABALI ! 🔥';
                try { if (window.DabaliAudioPro) window.DabaliAudioPro.playDjembe('slap', 0, 1.0); } catch (_) {}
                setTimeout(() => {
                    removeOverlay(countdownOverlay);
                    countdownOverlay = null;
                    startLiveMatchNow();
                }, 480);
            }
        };
        tickCd();
    }

    function ensureHudDom() {
        if (!activeDuel) return;
        const board = document.getElementById('game-board');
        if (!board || !board.parentNode) return;
        removeOverlay(hudEl);
        const el = document.createElement('div');
        el.id = 'duel-pvp-hud';
        el.className = 'duel-pvp-hud';
        el.innerHTML = `
            <div class="duel-hud-row">
                <div class="duel-hud-player is-me">
                    <span class="duel-hud-name">${escapeHtmlSafe(activeDuel.myName)}</span>
                    <strong class="duel-hud-score" id="duel-my-score">0</strong>
                </div>
                <div class="duel-hud-center">
                    <span class="duel-hud-vs">⚔️ LIVE</span>
                    <span class="duel-hud-timer" id="duel-hud-timer">${activeDuel.durationSec}s</span>
                </div>
                <div class="duel-hud-player is-opp">
                    <span class="duel-hud-name">${escapeHtmlSafe(activeDuel.oppName)}</span>
                    <strong class="duel-hud-score" id="duel-opp-score">0</strong>
                </div>
            </div>
            <div class="duel-domination-bar">
                <div class="duel-dom-me" id="duel-dom-me" style="width:50%;"></div>
            </div>
            <div class="duel-hud-tip" id="duel-hud-tip">🔥 Combo ×3 ou Super-Combo = envoie un malus 🧊/📦 !</div>
        `;
        board.parentNode.insertBefore(el, board);
        hudEl = el;
    }

    function updateHudUI() {
        if (!activeDuel || !hudEl) return;
        const myScEl = hudEl.querySelector('#duel-my-score');
        const oppScEl = hudEl.querySelector('#duel-opp-score');
        const tmEl = hudEl.querySelector('#duel-hud-timer');
        const domEl = hudEl.querySelector('#duel-dom-me');
        if (myScEl) myScEl.textContent = String(activeDuel.myScore);
        if (oppScEl) oppScEl.textContent = String(activeDuel.oppScore);
        if (tmEl) tmEl.textContent = `${Math.max(0, activeDuel.remainingSec)}s`;
        if (domEl) {
            const total = Math.max(1, activeDuel.myScore + activeDuel.oppScore);
            const pct = activeDuel.myScore === activeDuel.oppScore ? 50 : Math.max(12, Math.min(88, Math.round((activeDuel.myScore / total) * 100)));
            domEl.style.width = `${pct}%`;
        }
    }

    function flashHudTip(text, isDanger = false) {
        if (!hudEl) return;
        const tipEl = hudEl.querySelector('#duel-hud-tip');
        if (!tipEl) return;
        tipEl.textContent = text;
        tipEl.classList.toggle('is-danger', isDanger);
        setTimeout(() => {
            if (tipEl && tipEl.isConnected) {
                tipEl.classList.remove('is-danger');
                tipEl.textContent = '🔥 Combo ×3 ou Super-Combo = envoie un malus 🧊/📦 !';
            }
        }, 2800);
    }

    function startLiveMatchNow() {
        if (!activeDuel) return;
        activeDuel.started = true;
        if (apiBridge && typeof apiBridge.startDuelBoard === 'function') {
            apiBridge.startDuelBoard(activeDuel.durationSec);
        }
        ensureHudDom();
        updateHudUI();
        if (typeof window.updateTileSize === 'function') {
            setTimeout(() => window.updateTileSize(), 40);
        }

        // Compte à rebours local 1s
        activeDuel.matchTimer = setInterval(() => {
            if (!activeDuel || activeDuel.finished) return;
            activeDuel.myScore = (apiBridge && typeof apiBridge.getCurrentScore === 'function') ? apiBridge.getCurrentScore() : activeDuel.myScore;
            activeDuel.remainingSec = Math.max(0, activeDuel.remainingSec - 1);
            updateHudUI();
            if (activeDuel.remainingSec <= 0) {
                finishCurrentDuel();
            }
        }, 1000);

        if (activeDuel.mode === 'bot') {
            // Bot Chef Koffi intelligent qui joue en direct et envoie des malus !
            activeDuel.botTimer = setInterval(() => {
                if (!activeDuel || activeDuel.finished) return;
                const gain = 70 + Math.floor(Math.random() * 145);
                activeDuel.oppScore += gain;
                if (gain > 185) {
                    activeDuel.oppComboMax = Math.max(activeDuel.oppComboMax, 3);
                    const kind = Math.random() > 0.5 ? 'ice' : 'crate';
                    receiveIncomingAttack({ kind, count: 1, from: activeDuel.oppName });
                }
                updateHudUI();
            }, 2200);
        } else {
            // Sync réseau live toutes les 1,5s avec /api/duel
            activeDuel.syncTimer = setInterval(syncOnlineState, SYNC_INTERVAL_MS);
        }
    }

    function receiveIncomingAttack(atk) {
        if (!activeDuel || activeDuel.finished || !atk) return;
        const label = atk.kind === 'ice' ? '🧊 GLAÇON' : '📦 CAISSE';
        flashHudTip(`⚡ ${atk.from || activeDuel.oppName} t'envoie ${atk.count || 1} ${label} !`, true);
        if (apiBridge && typeof apiBridge.applyPvpMalus === 'function') {
            apiBridge.applyPvpMalus(atk.kind, atk.count || 1, atk.from || activeDuel.oppName);
        }
    }

    async function syncOnlineState() {
        if (!activeDuel || activeDuel.finished || activeDuel.mode !== 'online') return;
        try {
            activeDuel.myScore = (apiBridge && typeof apiBridge.getCurrentScore === 'function') ? apiBridge.getCurrentScore() : activeDuel.myScore;
            const attackToSend = activeDuel.pendingOutgoingAttack;
            activeDuel.pendingOutgoingAttack = null;

            const data = await apiPostDuel({
                action: 'sync',
                code: activeDuel.code,
                playerToken: activeDuel.playerToken,
                score: activeDuel.myScore,
                comboMax: activeDuel.myComboMax,
                attack: attackToSend
            });

            if (!activeDuel || activeDuel.finished) return;
            const d = data.duel;
            if (d) {
                const isHost = activeDuel.role === 'host';
                activeDuel.oppScore = isHost ? d.guestScore : d.hostScore;
                activeDuel.oppComboMax = isHost ? d.guestComboMax : d.hostComboMax;
                if (typeof d.remainingSec === 'number') {
                    activeDuel.remainingSec = Math.min(activeDuel.remainingSec, d.remainingSec);
                }
                updateHudUI();
            }
            if (Array.isArray(data.incomingAttacks)) {
                data.incomingAttacks.forEach(receiveIncomingAttack);
            }
            if (data.opponentForfeit || (d && d.status === 'finished')) {
                finishCurrentDuel(Boolean(data.opponentForfeit), d);
            }
        } catch (_) {}
    }

    function notifyCombo(comboCount = 1, usedSuperCombo = false) {
        if (!isDuelActive()) return;
        activeDuel.myComboMax = Math.max(activeDuel.myComboMax, comboCount);
        activeDuel.myScore = (apiBridge && typeof apiBridge.getCurrentScore === 'function') ? apiBridge.getCurrentScore() : activeDuel.myScore;
        updateHudUI();

        if (usedSuperCombo || comboCount >= 3) {
            const kind = usedSuperCombo ? 'crate' : 'ice';
            const count = usedSuperCombo ? 2 : 1;
            activeDuel.pendingOutgoingAttack = { kind, count };
            flashHudTip(`🔥 SUPER ATTAQUE ! ${count} ${kind === 'ice' ? '🧊' : '📦'} envoyé à ${activeDuel.oppName} !`, false);
        }
    }

    async function finishCurrentDuel(byForfeit = false, serverDuel = null) {
        if (!activeDuel || activeDuel.finished) return;
        activeDuel.finished = true;
        clearAllTimers();
        if (apiBridge && typeof apiBridge.stopDuelBoard === 'function') apiBridge.stopDuelBoard();

        activeDuel.myScore = (apiBridge && typeof apiBridge.getCurrentScore === 'function') ? apiBridge.getCurrentScore() : activeDuel.myScore;
        let finalDuel = serverDuel;

        if (activeDuel.mode === 'online' && !finalDuel) {
            try {
                const res = await apiPostDuel({
                    action: 'finish',
                    code: activeDuel.code,
                    playerToken: activeDuel.playerToken,
                    score: activeDuel.myScore,
                    comboMax: activeDuel.myComboMax
                });
                finalDuel = res.duel;
                if (finalDuel) {
                    const isHost = activeDuel.role === 'host';
                    activeDuel.oppScore = isHost ? finalDuel.guestScore : finalDuel.hostScore;
                    activeDuel.oppComboMax = isHost ? finalDuel.guestComboMax : finalDuel.hostComboMax;
                }
            } catch (_) {}
        }

        const iWon = byForfeit || activeDuel.myScore > activeDuel.oppScore;
        const isDraw = !byForfeit && activeDuel.myScore === activeDuel.oppScore;
        showResultModal({ iWon, isDraw, byForfeit });
    }

    function showResultModal({ iWon, isDraw, byForfeit }) {
        if (!activeDuel) return;
        removeOverlay(resultOverlay);

        const title = byForfeit ? '🏆 VICTOIRE PAR FORFAIT !' : (isDraw ? '🤝 ÉGALITÉ PARFAITE !' : (iWon ? '🏆 TU AS GAGNÉ LE DUEL !' : '😤 DÉFAITE AU DUEL'));
        const snap = { ...activeDuel };
        const shareTxt = iWon
            ? `🏆 J'ai battu ${snap.oppName} (${snap.myScore} vs ${snap.oppScore}) en Duel 1v1 Live sur DABALI GAME 🇨🇮 ! Qui veut sa revanche ? 👉 https://game.dabaligame.fun`
            : `⚔️ Gros Duel 1v1 Live sur DABALI GAME 🇨🇮 (${snap.myScore} vs ${snap.oppScore}) ! Viens jouer ici 👉 https://game.dabaligame.fun`;

        const ov = document.createElement('div');
        ov.id = 'duel-result-overlay';
        ov.className = 'modal-overlay active';
        ov.innerHTML = `
            <div class="modal-card duel-modal-card">
                <div class="duel-badge-top">⚔️ RÉSULTAT DU DUEL 1v1</div>
                <h3 class="duel-title">${title}</h3>
                <div class="duel-score-compare">
                    <div class="duel-res-col ${iWon ? 'is-winner' : ''}">
                        <span>${escapeHtmlSafe(snap.myName)}</span>
                        <strong>${snap.myScore}</strong>
                        <small>Combo max ×${snap.myComboMax || 1}</small>
                    </div>
                    <div class="duel-res-vs">VS</div>
                    <div class="duel-res-col ${!iWon && !isDraw ? 'is-winner' : ''}">
                        <span>${escapeHtmlSafe(snap.oppName)}</span>
                        <strong>${snap.oppScore}</strong>
                        <small>Combo max ×${snap.oppComboMax || 1}</small>
                    </div>
                </div>
                <button type="button" class="duel-primary-btn" id="duel-btn-rematch">🔁 Revanche !</button>
                <a href="https://wa.me/?text=${encodeURIComponent(shareTxt)}" target="_blank" rel="noopener noreferrer" class="duel-wa-btn">📲 Partager le score sur WhatsApp</a>
                <button type="button" class="duel-secondary-btn" id="duel-btn-exit">🏠 Retour à la campagne</button>
            </div>
        `;
        document.body.appendChild(ov);
        resultOverlay = ov;

        if (iWon) {
            try {
                if (window.DabaliVFX && typeof window.DabaliVFX.victoryConfetti === 'function') window.DabaliVFX.victoryConfetti();
                if (window.DabaliAudioPro) window.DabaliAudioPro.playDjembeRoll('victory');
            } catch (_) {}
        }

        ov.querySelector('#duel-btn-rematch')?.addEventListener('click', () => {
            const wasBot = snap.mode === 'bot';
            cleanupDuel();
            if (wasBot) {
                launchSyncedMatch({
                    mode: 'bot',
                    code: 'BOT-LIVE',
                    playerToken: 'bot-local',
                    role: 'host',
                    seed: Math.floor(100000 + Math.random() * 899999),
                    durationSec: 90,
                    myName: getMyName(),
                    oppName: 'Chef Koffi 🤖',
                    countdownMs: 3000
                });
            } else {
                openLobby('');
            }
        });

        ov.querySelector('#duel-btn-exit')?.addEventListener('click', () => {
            cleanupDuel();
            if (apiBridge && typeof apiBridge.exitDuelToCampaign === 'function') apiBridge.exitDuelToCampaign();
        });
    }

    function checkUrlForDuel() {
        try {
            const params = new URLSearchParams(window.location.search);
            const duelCode = params.get('duel');
            if (duelCode && duelCode.trim().length >= 4) {
                setTimeout(() => openLobby(duelCode.trim().toUpperCase()), 650);
                return true;
            }
        } catch (_) {}
        return false;
    }

    function init(bridge) {
        apiBridge = bridge;
        // Reconnexion immédiate quand le joueur revient de WhatsApp !
        if (typeof document !== 'undefined' && document.addEventListener) {
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible' && activeDuel && activeDuel.mode === 'online' && !activeDuel.finished) {
                    syncOnlineState();
                }
            });
        }
    }

    window.DabaliDuel = {
        init,
        openLobby,
        closeLobby,
        checkUrlForDuel,
        isDuelActive,
        nextGridRandom,
        notifyCombo,
        cleanupDuel,
        createSeededRng,
        _getStateForTest() { return activeDuel ? { ...activeDuel } : null; }
    };
})();
