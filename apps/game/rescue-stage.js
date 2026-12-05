// ============================================================================
// DABALI GAME v5.0 — SCÈNES DE SAUVETAGE « SAUVEZ LE CHEF ! »
// Inspiré de Royal Match Rescue : Poursuite du Serpent Python & Crue de la Lagune
// 100% autonome, 100% hors-ligne (SVG 3D cartoon + 60 FPS)
// ============================================================================
(function () {
    'use strict';

    const RESCUE_LEVELS = {
        5:  { mode: 'flood', title: 'SAUVEZ LE CHEF : CRUE DE LA LAGUNE !', rocks: 5, rewardPts: 350, bonusBooster: true },
        8:  { mode: 'snake', title: 'SAUVEZ LE CHEF : POURSUITE DU SERPENT !', rocks: 5, rewardPts: 400, bonusMoves: 2 },
        17: { mode: 'flood', title: 'SAUVEZ LE CHEF : MARÉE MONTANTE !', rocks: 6, rewardPts: 400, bonusBooster: true },
        25: { mode: 'snake', title: 'SAUVEZ LE CHEF : PYTHON DU BANCO !', rocks: 6, rewardPts: 450, bonusMoves: 2 },
        26: { mode: 'flood', title: 'SAUVEZ LE CHEF : CRUE EXTRÊME !', rocks: 6, rewardPts: 450, bonusBooster: true },
        29: { mode: 'snake', title: 'SAUVEZ LE CHEF : SERPENT ROYAL !', rocks: 7, rewardPts: 500, bonusMoves: 3 }
    };

    const SNAKE_SVG = `<svg viewBox="0 0 88 54" width="66" height="40" aria-hidden="true">
        <defs>
            <linearGradient id="snkBody" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#A3E635"/>
                <stop offset="55%" stop-color="#22C55E"/>
                <stop offset="100%" stop-color="#14532D"/>
            </linearGradient>
        </defs>
        <path d="M2,28 Q16,12 30,26 T58,26 L74,26 C82,26 84,36 74,38 L54,38 Q38,44 24,34 T2,36 Z" fill="url(#snkBody)" stroke="#052E16" stroke-width="2.4"/>
        <ellipse cx="69" cy="27" rx="13" ry="11" fill="url(#snkBody)" stroke="#052E16" stroke-width="2.4"/>
        <circle cx="72" cy="23" r="4" fill="#FEF08A" stroke="#14532D" stroke-width="1.4"/>
        <circle cx="73" cy="23" r="2" fill="#111"/>
        <path d="M81,29 L87,27 M84,28 L87,31" stroke="#EF4444" stroke-width="2" stroke-linecap="round"/>
    </svg>`;

    const CHEF_SVG = `<svg viewBox="0 0 56 64" width="38" height="44" aria-hidden="true">
        <!-- Toque blanche de Chef -->
        <path d="M14,22 C10,12 18,6 28,8 C38,6 46,12 42,22 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="2"/>
        <rect x="15" y="19" width="26" height="6" rx="2" fill="#FFD700" stroke="#92400E" stroke-width="1.5"/>
        <!-- Visage -->
        <circle cx="28" cy="31" r="10" fill="#8D5524" stroke="#3E2723" stroke-width="2"/>
        <circle cx="25" cy="30" r="2.2" fill="#FFF"/><circle cx="25.5" cy="30" r="1.1" fill="#111"/>
        <circle cx="32" cy="30" r="2.2" fill="#FFF"/><circle cx="32.5" cy="30" r="1.1" fill="#111"/>
        <path d="M25,35 Q28,38 32,35" stroke="#FFF" stroke-width="1.8" fill="none" stroke-linecap="round"/>
        <!-- Tablier & bras qui poussent -->
        <rect x="17" y="40" width="22" height="18" rx="6" fill="#FF7A00" stroke="#7C2D12" stroke-width="2"/>
        <path d="M36,44 L48,42" stroke="#8D5524" stroke-width="5" stroke-linecap="round"/>
    </svg>`;

    let stageEl = null;
    let state = null;
    let api = null;

    function cleanup() {
        if (stageEl && stageEl.parentNode) stageEl.remove();
        stageEl = null;
        state = null;
    }

    function renderStage() {
        if (!state) return;
        const board = document.getElementById('game-board');
        if (!board || !board.parentNode) return;

        if (!stageEl) {
            stageEl = document.createElement('div');
            stageEl.id = 'rescue-stage';
            stageEl.className = `rescue-stage rescue-mode-${state.cfg.mode}`;
            board.parentNode.insertBefore(stageEl, board);
        }

        const progressPct = Math.min(100, Math.round(((state.cfg.rocks - state.rocksLeft) / state.cfg.rocks) * 100));
        const chefLeftPct = state.saved ? 76 : Math.min(64, 24 + Math.round(progressPct * 0.42));
        const dangerPct = state.saved ? 0 : Math.min(82, state.danger);

        let rocksHtml = '';
        for (let i = 0; i < state.rocksLeft; i++) {
            const colorClass = i % 2 === 0 ? 'rock-blue' : 'rock-pink';
            rocksHtml += `<span class="rescue-rock ${colorClass}">🪨</span>`;
        }

        const dangerVisual = state.cfg.mode === 'snake'
            ? `<div class="rescue-snake-actor" style="left:${Math.max(-6, Math.round(dangerPct * 0.42) - 10)}%;">${SNAKE_SVG}</div>`
            : `<div class="rescue-water-wave" style="width:${Math.max(14, Math.round(dangerPct * 0.58))}%;">🌊🌊</div>`;

        stageEl.classList.toggle('rescue-saved', state.saved);
        stageEl.classList.toggle('rescue-danger-high', !state.saved && dangerPct >= 62);

        stageEl.innerHTML = `
            <div class="rescue-header-bar">
                <span class="rescue-title-pill">${state.saved ? '✅ CHEF SAUVÉ !' : state.cfg.title}</span>
                <span class="rescue-counter">${state.saved ? 'SORTIE ATTEINTE 🏆' : `🪨 ${state.rocksLeft} bloc${state.rocksLeft > 1 ? 's' : ''}`}</span>
            </div>
            <div class="rescue-track">
                ${dangerVisual}
                <div class="rescue-chef-actor" style="left:${chefLeftPct}%;">${CHEF_SVG}</div>
                <div class="rescue-rocks-wall" style="left:${Math.min(72, chefLeftPct + 14)}%;">${rocksHtml}</div>
                <div class="rescue-exit-sign">SORTIE ➔</div>
            </div>
        `;
    }

    window.DabaliRescue = {
        getConfigForLevel(lvl) {
            return RESCUE_LEVELS[lvl] || null;
        },

        initForLevel(lvl, helpers) {
            cleanup();
            const cfg = RESCUE_LEVELS[lvl];
            if (!cfg) return false;
            api = helpers;
            state = {
                cfg,
                rocksLeft: cfg.rocks,
                danger: 26,
                saved: false
            };
            renderStage();
            return true;
        },

        onPlayerMoveResolved({ comboCount = 1, usedSuperCombo = false } = {}) {
            if (!state || state.saved || !api) return;

            const smashPower = usedSuperCombo ? 2 : (comboCount >= 2 ? 2 : 1);
            state.rocksLeft = Math.max(0, state.rocksLeft - smashPower);

            if (comboCount >= 2 || usedSuperCombo) {
                // Les combos repoussent le serpent / pompent la crue !
                state.danger = Math.max(10, state.danger - 16);
            } else {
                // Le danger avance légèrement si on fait un simple match
                state.danger = Math.min(78, state.danger + 7);
            }

            if (state.rocksLeft <= 0) {
                state.saved = true;
                state.danger = 0;
                renderStage();

                api.addBonusScore(state.cfg.rewardPts);
                let msg = `🎉 CHEF SAUVÉ ! +${state.cfg.rewardPts} PTS !`;
                if (state.cfg.bonusMoves) {
                    api.addBonusMoves(state.cfg.bonusMoves);
                    msg = `🐍 CHEF SAUVÉ ! +${state.cfg.rewardPts} PTS & +${state.cfg.bonusMoves} COUPS !`;
                } else if (state.cfg.bonusBooster && api.addBonusBooster) {
                    api.addBonusBooster('bomb', 1);
                    msg = `🌊 CHEF SAUVÉ ! +${state.cfg.rewardPts} PTS & +1 💣 !`;
                }
                const rect = stageEl ? stageEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: 120, width: 0, height: 0 };
                api.showFloatingText(rect.left + rect.width / 2, rect.top + 35, msg, '#00FF7F');
                if (window.DabaliVFX) window.DabaliVFX.burst(rect.left + rect.width / 2, rect.top + 35, '#FFD700', 26);
                if (window.DabaliAudioPro) window.DabaliAudioPro.playDjembeRoll('combo');
                return;
            }

            renderStage();
        },

        cleanup
    };
})();
