// ============================================================================
// DABALI GAME v6.3 — COULOIR DE SAUVETAGE 3D IN-BOARD « SAUVEZ LE CHEF ! »
// - Couloir 3D creusé DIRECTEMENT AU MILIEU de la grille 8x8 (rangée 3)
// - Poursuite 100% AUTOMATIQUE pas à pas (Vague de la Lagune / Python 3D)
// - Raccourci Turbo (⚡) débloqué par combos / matchs adjacents au couloir
// - Coffre Bonus Sauvetage (+20s, +3 coups, +500 pts, 2 tuiles spéciales !)
// - Mode Hardcore : si le poursuivant attrape le Chef -> Défaite immédiate !
// ============================================================================
(function () {
    'use strict';

    const CORRIDOR_ROW = 3;

    const RESCUE_LEVELS = {
        5:  {
            mode: 'flood',
            row: CORRIDOR_ROW,
            title: 'SAUVEZ LE CHEF : CRUE DE LA LAGUNE !',
            caughtMessage: 'La crue de la lagune a rattrapé le Chef ! Casse vite près du couloir pour ouvrir la sortie !',
            barriers: 5,
            tickMs: 2500,
            stepPct: 2.3,
            rewardPts: 500,
            bonusTime: 20,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        8:  {
            mode: 'snake',
            row: CORRIDOR_ROW,
            title: 'SAUVEZ LE CHEF : POURSUITE DU PYTHON 3D !',
            caughtMessage: 'Le gros Python 3D a rattrapé le Chef ! Enchaîne les combos près du couloir pour le repousser !',
            barriers: 5,
            tickMs: 2400,
            stepPct: 2.5,
            rewardPts: 500,
            bonusTime: 20,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        17: {
            mode: 'flood',
            row: CORRIDOR_ROW,
            title: 'SAUVEZ LE CHEF : MARÉE MONTANTE !',
            caughtMessage: 'La marée montante a submergé le couloir du Chef !',
            barriers: 6,
            tickMs: 2300,
            stepPct: 2.6,
            rewardPts: 550,
            bonusTime: 20,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        25: {
            mode: 'snake',
            row: CORRIDOR_ROW,
            title: 'SAUVEZ LE CHEF : PYTHON DU BANCO !',
            caughtMessage: 'Le Python du Banco a attrapé le Chef dans le couloir !',
            barriers: 6,
            tickMs: 2200,
            stepPct: 2.8,
            rewardPts: 600,
            bonusTime: 22,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        26: {
            mode: 'flood',
            row: CORRIDOR_ROW,
            title: 'SAUVEZ LE CHEF : CRUE EXTRÊME !',
            caughtMessage: 'La crue extrême de la lagune a rattrapé le Chef !',
            barriers: 6,
            tickMs: 2150,
            stepPct: 2.9,
            rewardPts: 600,
            bonusTime: 22,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        29: {
            mode: 'snake',
            row: CORRIDOR_ROW,
            title: 'SAUVEZ LE CHEF : SERPENT ROYAL !',
            caughtMessage: 'Le Serpent Royal a rattrapé le Chef avant la sortie !',
            barriers: 7,
            tickMs: 2100,
            stepPct: 3.0,
            rewardPts: 700,
            bonusTime: 25,
            bonusMoves: 4,
            bonusSpecials: 3
        }
    };

    const SNAKE_3D_HTML = `<img src="assets/sprites/snake_3d.png" alt="Python 3D" draggable="false">`;
    const CHEF_3D_HTML = `<img src="assets/sprites/chef_avatar_3d.png" alt="Chef 3D" draggable="false">`;

    let hudEl = null;
    let corridorEl = null;
    let chaseTimer = null;
    let state = null;
    let api = null;

    function isCorridorLevel(lvl) {
        return Boolean(RESCUE_LEVELS[lvl]);
    }

    function isCorridorCell(lvl, r, c) {
        const cfg = RESCUE_LEVELS[lvl];
        if (!cfg) return false;
        return r === cfg.row && c >= 0 && c < 8;
    }

    function stopChaseLoop() {
        if (chaseTimer) {
            clearInterval(chaseTimer);
            chaseTimer = null;
        }
    }

    function cleanup() {
        stopChaseLoop();
        if (hudEl && hudEl.parentNode) hudEl.remove();
        if (corridorEl && corridorEl.parentNode) corridorEl.remove();
        hudEl = null;
        corridorEl = null;
        state = null;
    }

    function computeChefPct() {
        if (!state) return 26;
        if (state.saved) return 89;
        const ratio = Math.min(1, state.cleared / state.cfg.barriers);
        return Math.round(27 + ratio * 57); // De 27% jusqu'à 84% (juste devant la porte à 89%)
    }

    function positionCorridor() {
        if (!corridorEl || !state || !api) return;
        const m = api.getTileMetrics ? api.getTileMetrics() : { tileSize: 40, gap: 4 };
        const step = m.tileSize + m.gap;
        const totalWidth = 8 * m.tileSize + 7 * m.gap;
        const extraV = Math.min(6, Math.max(2, Math.round(m.gap * 0.85)));
        corridorEl.style.left = '0px';
        corridorEl.style.top = `${state.cfg.row * step - Math.round(extraV / 2)}px`;
        corridorEl.style.width = `${totalWidth}px`;
        corridorEl.style.height = `${m.tileSize + extraV}px`;
    }

    function ensureCorridorDom() {
        if (!state) return;
        const gridEl = document.getElementById('grid');
        if (!gridEl) return;

        if (!corridorEl || !corridorEl.isConnected) {
            corridorEl = document.createElement('div');
            corridorEl.id = 'rescue-inboard-corridor';
            corridorEl.className = `rescue-inboard-corridor rescue-mode-${state.cfg.mode}`;

            const pursuerHtml = state.cfg.mode === 'snake'
                ? `<div class="corridor-pursuer-snake" id="corridor-pursuer">${SNAKE_3D_HTML}</div>`
                : `<div class="corridor-pursuer-wave" id="corridor-pursuer">🌊</div>`;

            corridorEl.innerHTML = `
                <div class="corridor-floor-glow"></div>
                <div class="corridor-shortcut-pad" id="corridor-shortcut" style="left:56%;" title="Raccourci Turbo ⚡">⚡</div>
                <div id="corridor-barriers-layer"></div>
                ${pursuerHtml}
                <div class="corridor-chef" id="corridor-chef">${CHEF_3D_HTML}</div>
                <div class="corridor-exit-gate"><span>🚪</span><span>SORTIE</span></div>
            `;
            gridEl.appendChild(corridorEl);
        }
        positionCorridor();
    }

    function renderBarriers() {
        if (!corridorEl || !state) return;
        const layer = corridorEl.querySelector('#corridor-barriers-layer');
        if (!layer) return;

        const remaining = Math.max(0, state.cfg.barriers - state.cleared);
        if (state.saved || remaining <= 0) {
            layer.innerHTML = '';
            return;
        }

        const chefPct = computeChefPct();
        const startLeft = Math.min(76, chefPct + 8);
        const endLeft = 83;
        const span = Math.max(10, endLeft - startLeft);
        let html = '';

        for (let i = 0; i < remaining; i++) {
            const leftPct = remaining === 1
                ? Math.min(77, startLeft)
                : Math.min(78, startLeft + (i / Math.max(1, remaining - 1)) * (span - 6));
            const colorClass = (state.cleared + i) % 2 === 0 ? 'barrier-blue' : 'barrier-pink';
            const crackClass = (i === 0 && state.frontCracked) ? ' barrier-cracked' : '';
            html += `<div class="corridor-barrier ${colorClass}${crackClass}" style="left:${leftPct.toFixed(1)}%;">🪨</div>`;
        }
        layer.innerHTML = html;
    }

    function renderHudAndCorridor(animateSprint = false) {
        if (!state) return;
        const board = document.getElementById('game-board');
        if (board && board.parentNode && (!hudEl || !hudEl.isConnected)) {
            hudEl = document.createElement('div');
            hudEl.id = 'rescue-hud-strip';
            hudEl.className = 'rescue-hud-strip';
            board.parentNode.insertBefore(hudEl, board);
        }

        ensureCorridorDom();

        const chefPct = computeChefPct();
        const gapPct = chefPct - state.pursuerPct;
        const highDanger = !state.saved && !state.caught && gapPct <= 14;
        const remaining = Math.max(0, state.cfg.barriers - state.cleared);

        if (hudEl) {
            hudEl.classList.toggle('rescue-saved', state.saved);
            hudEl.classList.toggle('rescue-danger-high', highDanger);
            const icon = state.cfg.mode === 'snake' ? '🐍' : '🌊';
            const titleText = state.saved
                ? '👑 CHEF SAUVÉ ! +20s • +3 COUPS • +2 SPÉCIAUX !'
                : (state.caught
                    ? '😱 LE CHEF A ÉTÉ ATTRAPÉ !'
                    : (highDanger ? `⚠️ DANGER ! Casse vite près du couloir ${icon}` : state.cfg.title));
            const rightText = state.saved
                ? 'SORTIE 🏆'
                : `🪨 ${remaining} bloc${remaining > 1 ? 's' : ''}`;
            hudEl.innerHTML = `
                <span class="rescue-title-pill">${titleText}</span>
                <span class="rescue-counter">${rightText}</span>
            `;
        }

        if (corridorEl) {
            corridorEl.classList.toggle('rescue-saved', state.saved);
            corridorEl.classList.toggle('rescue-danger-high', highDanger);

            const chefEl = corridorEl.querySelector('#corridor-chef');
            if (chefEl) {
                chefEl.style.left = `${chefPct}%`;
                if (animateSprint) {
                    chefEl.classList.remove('is-sprinting');
                    void chefEl.offsetWidth;
                    chefEl.classList.add('is-sprinting');
                }
            }

            const pursuerEl = corridorEl.querySelector('#corridor-pursuer');
            if (pursuerEl) {
                if (state.cfg.mode === 'snake') {
                    pursuerEl.style.left = `${Math.max(4, Math.min(92, state.pursuerPct))}%`;
                } else {
                    pursuerEl.style.width = `${Math.max(8, Math.min(96, state.pursuerPct))}%`;
                }
            }

            const shortcutEl = corridorEl.querySelector('#corridor-shortcut');
            if (shortcutEl) {
                shortcutEl.style.display = (state.saved || chefPct >= 62) ? 'none' : 'flex';
            }

            renderBarriers();

            if (state.saved && !corridorEl.querySelector('.corridor-saved-banner')) {
                const winOverlay = document.createElement('div');
                winOverlay.className = 'corridor-saved-banner';
                winOverlay.innerHTML = `<span>👑 CHEF SAUVÉ ! BONUS DÉBLOQUÉS ⚡</span>`;
                corridorEl.appendChild(winOverlay);
            }
        }
    }

    function startChaseLoop() {
        stopChaseLoop();
        if (!state || state.saved || state.caught) return;

        chaseTimer = setInterval(() => {
            if (!state || state.saved || state.caught || !api) {
                stopChaseLoop();
                return;
            }
            if (api.isGameActive && !api.isGameActive()) return;

            // Le poursuivant avance doucement pas à pas de façon automatique !
            state.pursuerPct = Math.min(95, Number((state.pursuerPct + state.cfg.stepPct).toFixed(1)));
            const chefPct = computeChefPct();

            renderHudAndCorridor(false);

            // MODE HARDCORE (Choix 2) : si le poursuivant touche le Chef -> défaite immédiate !
            if (state.pursuerPct >= chefPct - 3.5) {
                state.caught = true;
                stopChaseLoop();
                renderHudAndCorridor(false);

                const rect = corridorEl ? corridorEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: 200, width: 0, height: 0 };
                api.showFloatingText(rect.left + rect.width / 2, rect.top, '😱 CHEF ATTRAPÉ !', '#EF4444');
                if (window.DabaliVFX) window.DabaliVFX.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#EF4444', 24);
                if (api.triggerRescueFailure) {
                    api.triggerRescueFailure(state.cfg.caughtMessage);
                }
            }
        }, state.cfg.tickMs || 2400);
    }

    function triggerChefSavedRewards() {
        if (!state || !api) return;
        state.saved = true;
        stopChaseLoop();
        renderHudAndCorridor(true);

        const cfg = state.cfg;
        api.addBonusScore(cfg.rewardPts || 500);
        if (cfg.bonusMoves && api.addBonusMoves) api.addBonusMoves(cfg.bonusMoves);
        if (cfg.bonusTime && api.addBonusTime) api.addBonusTime(cfg.bonusTime);
        if (cfg.bonusSpecials && api.spawnBonusSpecialTiles) api.spawnBonusSpecialTiles(cfg.bonusSpecials);

        const rect = corridorEl ? corridorEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: 200, width: 0, height: 0 };
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        api.showFloatingText(cx, cy - 20, `👑 CHEF SAUVÉ ! +${cfg.bonusTime}s • +${cfg.bonusMoves} COUPS • +${cfg.bonusSpecials} ⚡`, '#00FF7F');
        if (window.DabaliVFX) {
            window.DabaliVFX.burst(cx, cy, '#FFD700', 36);
            window.DabaliVFX.victoryConfetti();
        }
        if (window.DabaliAudioPro) window.DabaliAudioPro.playDjembeRoll('victory');
    }

    window.DabaliRescue = {
        getConfigForLevel(lvl) {
            return RESCUE_LEVELS[lvl] || null;
        },

        isCorridorLevel,
        isCorridorCell,

        initForLevel(lvl, helpers) {
            cleanup();
            const cfg = RESCUE_LEVELS[lvl];
            if (!cfg) return false;
            api = helpers;
            state = {
                cfg,
                cleared: 0,
                pursuerPct: 7,
                frontCracked: false,
                saved: false,
                caught: false
            };
            renderHudAndCorridor(false);
            startChaseLoop();
            return true;
        },

        onPlayerMoveResolved({ destroyedCells = [], comboCount = 1, usedSuperCombo = false } = {}) {
            if (!state || state.saved || state.caught || !api) return;

            const row = state.cfg.row;
            const touchedNearCorridor = Array.isArray(destroyedCells) && destroyedCells.some(
                cell => Math.abs(cell.r - row) === 1
            );

            // Calcul d'avancement du Chef :
            // - Super-Combo ou Combo x2+ près du couloir => Raccourci Turbo (+2 blocs + recul poursuivant !)
            // - Match adjacent au couloir => x2 efficacité (+2 blocs si >=4 tuiles ou combo, sinon +1 bloc net + fissure)
            // - Match ailleurs => +1 bloc (progression fluide)
            let advance = 1;
            let usedShortcut = false;
            if (usedSuperCombo || (comboCount >= 2 && touchedNearCorridor) || (touchedNearCorridor && destroyedCells.length >= 4)) {
                advance = 2;
                usedShortcut = true;
            }

            state.cleared = Math.min(state.cfg.barriers, state.cleared + advance);
            state.frontCracked = touchedNearCorridor && !usedShortcut;

            // Les combos et coups près du couloir repoussent le poursuivant !
            if (usedSuperCombo || comboCount >= 2) {
                state.pursuerPct = Math.max(5, Number((state.pursuerPct - (usedSuperCombo ? 12 : 8)).toFixed(1)));
                const rect = corridorEl ? corridorEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: 200, width: 0 };
                const pushLabel = state.cfg.mode === 'snake' ? '🐍 PYTHON REPOUSSÉ !' : '🌊 VAGUE REPOUSSÉE !';
                api.showFloatingText(rect.left + rect.width * 0.35, rect.top - 12, pushLabel, '#38BDF8');
            } else if (touchedNearCorridor) {
                state.pursuerPct = Math.max(5, Number((state.pursuerPct - 3.5).toFixed(1)));
            }

            if (usedShortcut && state.cleared < state.cfg.barriers) {
                const rect = corridorEl ? corridorEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: 200, width: 0 };
                api.showFloatingText(rect.left + rect.width * 0.6, rect.top - 10, '⚡ RACCOURCI TURBO ! +2', '#FFD700');
            }

            if (state.cleared >= state.cfg.barriers) {
                triggerChefSavedRewards();
                return;
            }

            renderHudAndCorridor(true);
        },

        reposition() {
            positionCorridor();
        },

        cleanup
    };
})();
