// ============================================================================
// DABALI GAME v7.1 — ARÈNE 3D « BATAILLE DES BASTIONS » (TIRS PAR COLONNES !)
// - Inspiré des batailles de tours 3D : 4 à 6 Tourelles Gardiennes alignées
//   en face des colonnes de la grille 8x8 + 1 Grand Bastion Royal au centre !
// - Chaque tuile cassée dans une colonne `c` envoie un rayon d'énergie vertical
//   (or/feu/cyan) tout droit vers la tourelle en face, puis sur le Bastion !
// - Barres de PV en temps réel, explosions 3D, Coffre Victoire Bastion !
// ============================================================================
(function () {
    'use strict';

    const BATTLE_LEVELS = {
        6: {
            title: '⚔️ ASSAUT DU MAQUIS : BASTION DE MARCORY',
            theme: 'forest',
            bastionHp: 75,
            turrets: [
                { id: 't0', cols: [0, 1], x: 14, y: 74, hp: 14 },
                { id: 't1', cols: [2, 3], x: 38, y: 80, hp: 16 },
                { id: 't2', cols: [4, 5], x: 62, y: 80, hp: 16 },
                { id: 't3', cols: [6, 7], x: 86, y: 74, hp: 14 }
            ],
            rewardPts: 650,
            bonusTime: 20,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        11: {
            title: '⚔️ ASSAUT DU MARCHÉ : BASTION DE TREICHVILLE',
            theme: 'market',
            bastionHp: 95,
            turrets: [
                { id: 't0', cols: [0, 1], x: 14, y: 72, hp: 16 },
                { id: 't1', cols: [2, 3], x: 37, y: 82, hp: 18 },
                { id: 't2', cols: [4, 5], x: 63, y: 82, hp: 18 },
                { id: 't3', cols: [6, 7], x: 86, y: 72, hp: 16 }
            ],
            rewardPts: 750,
            bonusTime: 22,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        16: {
            title: '⚔️ FORTERESSE DES ÉPICES : KOUMASSI',
            theme: 'volcanic',
            bastionHp: 115,
            turrets: [
                { id: 't0', cols: [0, 1], x: 12, y: 72, hp: 18 },
                { id: 't1', cols: [2],    x: 32, y: 82, hp: 18 },
                { id: 't2', cols: [3, 4], x: 50, y: 84, hp: 20 },
                { id: 't3', cols: [5],    x: 68, y: 82, hp: 18 },
                { id: 't4', cols: [6, 7], x: 88, y: 72, hp: 18 }
            ],
            rewardPts: 850,
            bonusTime: 22,
            bonusMoves: 4,
            bonusSpecials: 2
        },
        23: {
            title: '⚔️ CITADELLE DE BRAISE : ABOBO',
            theme: 'volcanic',
            bastionHp: 145,
            turrets: [
                { id: 't0', cols: [0],    x: 10, y: 72, hp: 20 },
                { id: 't1', cols: [1, 2], x: 26, y: 82, hp: 20 },
                { id: 't2', cols: [3],    x: 42, y: 84, hp: 22 },
                { id: 't3', cols: [4],    x: 58, y: 84, hp: 22 },
                { id: 't4', cols: [5, 6], x: 74, y: 82, hp: 20 },
                { id: 't5', cols: [7],    x: 90, y: 72, hp: 20 }
            ],
            rewardPts: 950,
            bonusTime: 24,
            bonusMoves: 4,
            bonusSpecials: 3
        },
        28: {
            title: '⚔️ CITADELLE ROYALE : PORT-BOUËT',
            theme: 'royal',
            bastionHp: 175,
            turrets: [
                { id: 't0', cols: [0],    x: 10, y: 70, hp: 22 },
                { id: 't1', cols: [1, 2], x: 26, y: 82, hp: 22 },
                { id: 't2', cols: [3],    x: 42, y: 84, hp: 24 },
                { id: 't3', cols: [4],    x: 58, y: 84, hp: 24 },
                { id: 't4', cols: [5, 6], x: 74, y: 82, hp: 22 },
                { id: 't5', cols: [7],    x: 90, y: 70, hp: 22 }
            ],
            rewardPts: 1100,
            bonusTime: 25,
            bonusMoves: 4,
            bonusSpecials: 3
        }
    };

    const SPRITES = {
        bastion: 'assets/sprites/bastion_3d.png',
        turret: 'assets/sprites/turret_3d.png'
    };

    let stageEl = null;
    let state = null;
    let api = null;

    function isBattleLevel(lvl) {
        return Boolean(BATTLE_LEVELS[lvl]);
    }

    function getConfigForLevel(lvl) {
        return BATTLE_LEVELS[lvl] || null;
    }

    function cleanup() {
        if (stageEl && stageEl.parentNode) stageEl.remove();
        document.querySelectorAll('.battle-column-beam, .battle-impact-pop').forEach(el => el.remove());
        stageEl = null;
        state = null;
    }

    function getAliveTurretsCount() {
        if (!state) return 0;
        return state.turrets.filter(t => t.hp > 0).length;
    }

    function renderArena() {
        if (!state) return;
        const board = document.getElementById('game-board');
        if (!board || !board.parentNode) return;

        if (!stageEl || !stageEl.isConnected) {
            stageEl = document.createElement('div');
            stageEl.id = 'battle-arena-stage';
            stageEl.className = `battle-arena-stage battle-theme-${state.cfg.theme || 'forest'}`;
            stageEl.innerHTML = `
                <div class="battle-arena-header">
                    <span class="battle-title-pill" id="battle-hdr-title">${state.cfg.title}</span>
                    <span class="battle-counter-pill" id="battle-hdr-count">🏰 ${state.bastionHp} PV</span>
                </div>
                <div class="battle-arena-viewport" id="battle-arena-viewport">
                    <div class="battle-checkered-ground"></div>
                    <div class="battle-bastion-unit" id="battle-bastion-unit">
                        <div class="battle-hp-bar bastion-hp-bar">
                            <div class="battle-hp-fill" id="battle-bastion-fill" style="width:100%;"></div>
                            <span class="battle-hp-text" id="battle-bastion-hp">${state.bastionHp}</span>
                        </div>
                        <img src="${SPRITES.bastion}" alt="Grand Bastion 3D" draggable="false">
                    </div>
                    <div class="battle-turrets-layer" id="battle-turrets-layer"></div>
                </div>
            `;
            board.parentNode.insertBefore(stageEl, board);
        }

        const hdrTitle = stageEl.querySelector('#battle-hdr-title');
        const hdrCount = stageEl.querySelector('#battle-hdr-count');
        const bastionUnit = stageEl.querySelector('#battle-bastion-unit');
        const bastionFill = stageEl.querySelector('#battle-bastion-fill');
        const bastionHpText = stageEl.querySelector('#battle-bastion-hp');
        const turretsLayer = stageEl.querySelector('#battle-turrets-layer');

        const bastionPct = Math.max(0, Math.round((state.bastionHp / Math.max(1, state.cfg.bastionHp)) * 100));
        if (bastionFill) bastionFill.style.width = `${bastionPct}%`;
        if (bastionHpText) bastionHpText.textContent = String(Math.max(0, state.bastionHp));
        if (bastionUnit) bastionUnit.classList.toggle('is-destroyed', state.won);

        if (hdrTitle) {
            hdrTitle.textContent = state.won
                ? `👑 BASTION DÉTRUIT ! +${state.cfg.bonusTime}s • +${state.cfg.bonusMoves} COUPS • +${state.cfg.bonusSpecials} ⚡`
                : state.cfg.title;
        }
        if (hdrCount) {
            hdrCount.textContent = state.won
                ? 'VICTOIRE 🏆'
                : `🏰 ${Math.max(0, state.bastionHp)} PV • 🛡️ ${getAliveTurretsCount()}`;
        }

        stageEl.classList.toggle('battle-won', state.won);

        if (turretsLayer) {
            turretsLayer.innerHTML = state.turrets.map(t => {
                if (t.hp <= 0) {
                    return `<div class="battle-turret-ruin" style="left:${t.x}%; top:${t.y}%;">💥</div>`;
                }
                const pct = Math.max(0, Math.round((t.hp / Math.max(1, t.maxHp)) * 100));
                return `
                    <div class="battle-turret-unit" data-turret-id="${t.id}" style="left:${t.x}%; top:${t.y}%;">
                        <div class="battle-hp-bar">
                            <div class="battle-hp-fill" style="width:${pct}%;"></div>
                            <span class="battle-hp-text">${t.hp}</span>
                        </div>
                        <img src="${SPRITES.turret}" alt="Tourelle Gardien 3D" draggable="false">
                    </div>
                `;
            }).join('');
        }

        const viewport = stageEl.querySelector('#battle-arena-viewport');
        if (state.won && viewport && !viewport.querySelector('.labyrinth-saved-overlay')) {
            const ov = document.createElement('div');
            ov.className = 'labyrinth-saved-overlay';
            ov.innerHTML = '<span>👑 BASTION CONQUIS ! COFFRE ROYAL ACTIVÉ ⚡</span>';
            viewport.appendChild(ov);
        }
    }

    function fireColumnBeam(colIdx, targetEl, beamColor, isHeavy) {
        if (!targetEl) return;
        const gridEl = document.getElementById('grid');
        const gridRect = gridEl ? gridEl.getBoundingClientRect() : { left: window.innerWidth * 0.15, top: window.innerHeight * 0.5, width: 280, height: 280 };
        const tgtRect = targetEl.getBoundingClientRect();

        const startX = gridRect.left + ((colIdx + 0.5) / 8) * gridRect.width;
        const startY = gridRect.top + gridRect.height * 0.35;
        const endX = tgtRect.left + tgtRect.width / 2;
        const endY = tgtRect.top + tgtRect.height * 0.55;

        // Faisceau Canvas VFX rapide si disponible
        try {
            if (window.DabaliVFX) {
                if (typeof window.DabaliVFX.laserBeam === 'function') {
                    window.DabaliVFX.laserBeam(startX, startY, endX, endY, beamColor);
                }
                if (typeof window.DabaliVFX.burst === 'function') {
                    window.DabaliVFX.burst(endX, endY, beamColor, isHeavy ? 22 : 12);
                }
            }
        } catch (_) {}

        // Rayon vertical CSS lumineux façon Royal Kingdom (Capture 5)
        const beam = document.createElement('div');
        beam.className = `battle-column-beam${isHeavy ? ' is-heavy' : ''}`;
        const dx = endX - startX;
        const dy = endY - startY;
        const dist = Math.hypot(dx, dy);
        const angleDeg = Math.atan2(dy, dx) * (180 / Math.PI);
        beam.style.left = `${startX}px`;
        beam.style.top = `${startY}px`;
        beam.style.width = `${dist.toFixed(1)}px`;
        beam.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`;
        beam.style.setProperty('--beam-color', beamColor);
        document.body.appendChild(beam);
        setTimeout(() => { if (beam.parentNode) beam.remove(); }, 360);
    }

    function triggerBastionVictory() {
        if (!state || state.won || !api) return;
        state.won = true;
        state.bastionHp = 0;
        renderArena();

        const cfg = state.cfg;
        try {
            api.addBonusScore(cfg.rewardPts || 700);
            if (cfg.bonusMoves && api.addBonusMoves) api.addBonusMoves(cfg.bonusMoves);
            if (cfg.bonusTime && api.addBonusTime) api.addBonusTime(cfg.bonusTime);
            if (cfg.bonusSpecials && api.spawnBonusSpecialTiles) api.spawnBonusSpecialTiles(cfg.bonusSpecials);

            const rect = stageEl ? stageEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: 150, width: 0, height: 0 };
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            api.showFloatingText(cx, cy, `👑 BASTION DÉTRUIT ! +${cfg.bonusTime}s • +${cfg.bonusMoves} COUPS • +${cfg.bonusSpecials} ⚡`, '#FFD700');
            if (window.DabaliVFX) {
                if (typeof window.DabaliVFX.megaExplosion === 'function') window.DabaliVFX.megaExplosion(cx, cy, 1.4);
                if (typeof window.DabaliVFX.victoryConfetti === 'function') window.DabaliVFX.victoryConfetti();
            }
            if (window.DabaliAudioPro && typeof window.DabaliAudioPro.playDjembeRoll === 'function') {
                window.DabaliAudioPro.playDjembeRoll('victory');
            }
        } catch (_) {}
    }

    window.DabaliBattle = {
        isBattleLevel,
        getConfigForLevel,

        initForLevel(lvl, helpers) {
            cleanup();
            const cfg = BATTLE_LEVELS[lvl];
            if (!cfg) return false;
            api = helpers;
            state = {
                level: lvl,
                cfg,
                bastionHp: cfg.bastionHp,
                turrets: cfg.turrets.map(t => ({ ...t, maxHp: t.hp })),
                won: false
            };
            renderArena();
            if (typeof window.updateTileSize === 'function') {
                setTimeout(() => window.updateTileSize(), 30);
            }
            return true;
        },

        onPlayerMoveResolved({ destroyedCells = [], comboCount = 1, usedSuperCombo = false } = {}) {
            if (!state || state.won || !api) return;

            // Regrouper les tuiles cassées par colonne `c` (tirs verticaux exacts par colonne !)
            const colCounts = new Map();
            if (Array.isArray(destroyedCells) && destroyedCells.length > 0) {
                destroyedCells.forEach(cell => {
                    const c = Math.max(0, Math.min(7, Number(cell?.c) || 0));
                    colCounts.set(c, (colCounts.get(c) || 0) + 1);
                });
            } else {
                colCounts.set(3, 3);
            }

            const mult = usedSuperCombo ? 1.8 : (comboCount >= 2 ? 1.35 : 1);
            const bastionEl = stageEl?.querySelector('#battle-bastion-unit');
            let beamsFired = 0;

            colCounts.forEach((tilesInCol, col) => {
                const dmg = Math.max(2, Math.round(tilesInCol * mult * 1.6));
                const turret = state.turrets.find(t => t.hp > 0 && t.cols.includes(col));
                const beamColor = usedSuperCombo ? '#EF4444' : (comboCount >= 2 ? '#FFD700' : '#38BDF8');

                if (turret) {
                    const tEl = stageEl?.querySelector(`.battle-turret-unit[data-turret-id="${turret.id}"]`);
                    if (beamsFired < 5) {
                        fireColumnBeam(col, tEl || bastionEl, beamColor, usedSuperCombo || comboCount >= 2);
                        beamsFired++;
                    }
                    const overflow = Math.max(0, dmg - turret.hp);
                    turret.hp = Math.max(0, turret.hp - dmg);
                    if (overflow > 0) {
                        state.bastionHp = Math.max(0, state.bastionHp - overflow);
                    }
                } else {
                    // Voie libre dans cette colonne -> tir direct sur le Grand Bastion !
                    if (beamsFired < 5) {
                        fireColumnBeam(col, bastionEl, '#FFD700', usedSuperCombo || comboCount >= 2);
                        beamsFired++;
                    }
                    state.bastionHp = Math.max(0, state.bastionHp - dmg);
                }
            });

            if (stageEl) {
                stageEl.classList.remove('diorama-hit');
                void stageEl.offsetWidth;
                stageEl.classList.add('diorama-hit');
                setTimeout(() => stageEl?.classList.remove('diorama-hit'), 240);
            }

            if (state.bastionHp <= 0) {
                triggerBastionVictory();
            } else {
                renderArena();
            }
        },

        _getStateForTest() {
            return state ? {
                level: state.level,
                bastionHp: state.bastionHp,
                aliveTurrets: getAliveTurretsCount(),
                won: state.won
            } : null;
        },

        cleanup
    };
})();
