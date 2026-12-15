// ============================================================================
// DABALI GAME v8.0 — BATAILLE DES CASES DU VILLAGE 3D + SORCIERS PATROUILLEURS
// - Cour de village africain en terre battue animée (torches, braises, poussière)
// - 4 à 6 Cases Gardiennes 3D + 1 Grande Case Royale 3D (HP renforcés)
// - 2 à 3 Sorciers / Féticheurs 3D patrouillent de façon autonome à 60 FPS :
//   * Si un tir passe dans leur colonne -> ils AVALENT la bombe (bouclier violet)
//     et RENVOIENT un sort sur la grille qui transforme une tuile d'ingrédient !
//   * Un Combo ×2 ou Super-Combo les ÉTOURDIT pendant 2 tours pour percer !
// - Pause 100% étanche + Zéro fuite mémoire !
// ============================================================================
(function () {
    'use strict';

    const BATTLE_LEVELS = {
        6: {
            title: '🔥 VILLAGE DE MARCORY : CASES & SORCIERS',
            bastionHp: 115,
            sorcererCount: 2,
            sorcererSpeed: 18,
            turrets: [
                { id: 't0', cols: [0, 1], x: 14, y: 72, hp: 22 },
                { id: 't1', cols: [2, 3], x: 38, y: 78, hp: 24 },
                { id: 't2', cols: [4, 5], x: 62, y: 78, hp: 24 },
                { id: 't3', cols: [6, 7], x: 86, y: 72, hp: 22 }
            ],
            rewardPts: 700,
            bonusTime: 20,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        11: {
            title: '🔥 VILLAGE DE TREICHVILLE : 2 SORCIERS',
            bastionHp: 140,
            sorcererCount: 2,
            sorcererSpeed: 21,
            turrets: [
                { id: 't0', cols: [0, 1], x: 14, y: 70, hp: 26 },
                { id: 't1', cols: [2, 3], x: 37, y: 78, hp: 28 },
                { id: 't2', cols: [4, 5], x: 63, y: 78, hp: 28 },
                { id: 't3', cols: [6, 7], x: 86, y: 70, hp: 26 }
            ],
            rewardPts: 800,
            bonusTime: 22,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        16: {
            title: '🔥 VILLAGE DE KOUMASSI : 3 SORCIERS !',
            bastionHp: 170,
            sorcererCount: 3,
            sorcererSpeed: 23,
            turrets: [
                { id: 't0', cols: [0, 1], x: 12, y: 70, hp: 28 },
                { id: 't1', cols: [2],    x: 32, y: 79, hp: 28 },
                { id: 't2', cols: [3, 4], x: 50, y: 81, hp: 32 },
                { id: 't3', cols: [5],    x: 68, y: 79, hp: 28 },
                { id: 't4', cols: [6, 7], x: 88, y: 70, hp: 28 }
            ],
            rewardPts: 900,
            bonusTime: 22,
            bonusMoves: 4,
            bonusSpecials: 2
        },
        23: {
            title: '🔥 GRAND VILLAGE D’ABOBO : 3 SORCIERS !',
            bastionHp: 205,
            sorcererCount: 3,
            sorcererSpeed: 25,
            turrets: [
                { id: 't0', cols: [0],    x: 10, y: 70, hp: 32 },
                { id: 't1', cols: [1, 2], x: 26, y: 79, hp: 32 },
                { id: 't2', cols: [3],    x: 42, y: 81, hp: 34 },
                { id: 't3', cols: [4],    x: 58, y: 81, hp: 34 },
                { id: 't4', cols: [5, 6], x: 74, y: 79, hp: 32 },
                { id: 't5', cols: [7],    x: 90, y: 70, hp: 32 }
            ],
            rewardPts: 1000,
            bonusTime: 24,
            bonusMoves: 4,
            bonusSpecials: 3
        },
        28: {
            title: '👑 VILLAGE ROYAL PORT-BOUËT : 3 SORCIERS',
            bastionHp: 240,
            sorcererCount: 3,
            sorcererSpeed: 27,
            turrets: [
                { id: 't0', cols: [0],    x: 10, y: 69, hp: 36 },
                { id: 't1', cols: [1, 2], x: 26, y: 79, hp: 36 },
                { id: 't2', cols: [3],    x: 42, y: 81, hp: 38 },
                { id: 't3', cols: [4],    x: 58, y: 81, hp: 38 },
                { id: 't4', cols: [5, 6], x: 74, y: 79, hp: 36 },
                { id: 't5', cols: [7],    x: 90, y: 69, hp: 36 }
            ],
            rewardPts: 1200,
            bonusTime: 25,
            bonusMoves: 4,
            bonusSpecials: 3
        },
        34: {
            title: '👑 YAMOUSSOUKRO : CASES & 3 SORCIERS',
            bastionHp: 255,
            sorcererCount: 3,
            sorcererSpeed: 28,
            turrets: [
                { id: 't0', cols: [0],    x: 10, y: 69, hp: 38 },
                { id: 't1', cols: [1, 2], x: 26, y: 79, hp: 38 },
                { id: 't2', cols: [3],    x: 42, y: 81, hp: 40 },
                { id: 't3', cols: [4],    x: 58, y: 81, hp: 40 },
                { id: 't4', cols: [5, 6], x: 74, y: 79, hp: 38 },
                { id: 't5', cols: [7],    x: 90, y: 69, hp: 38 }
            ],
            rewardPts: 1350,
            bonusTime: 25,
            bonusMoves: 4,
            bonusSpecials: 3
        },
        39: {
            title: '🔥 TIASSALÉ : CITADELLE DES 3 SORCIERS',
            bastionHp: 280,
            sorcererCount: 3,
            sorcererSpeed: 30,
            turrets: [
                { id: 't0', cols: [0],    x: 10, y: 69, hp: 42 },
                { id: 't1', cols: [1, 2], x: 26, y: 79, hp: 42 },
                { id: 't2', cols: [3],    x: 42, y: 81, hp: 44 },
                { id: 't3', cols: [4],    x: 58, y: 81, hp: 44 },
                { id: 't4', cols: [5, 6], x: 74, y: 79, hp: 42 },
                { id: 't5', cols: [7],    x: 90, y: 69, hp: 42 }
            ],
            rewardPts: 1600,
            bonusTime: 26,
            bonusMoves: 5,
            bonusSpecials: 3
        }
    };

    const SPRITES = {
        caseRoyale: 'assets/sprites/case_royale_3d.svg',
        caseHut: 'assets/sprites/case_hut_3d.svg',
        sorcerer: 'assets/sprites/sorcerer_3d.svg',
        villageBg: 'assets/battle_village_bg.svg'
    };

    let stageEl = null;
    let ambientEngine = null;
    let sorcRigs = {};
    let battleElapsed = 0;
    let rafId = null;
    let lastTs = 0;
    let state = null;
    let api = null;

    function isBattleLevel(lvl) { return Boolean(BATTLE_LEVELS[lvl]); }
    function getConfigForLevel(lvl) { return BATTLE_LEVELS[lvl] || null; }

    function stopLoop() {
        if (rafId !== null) {
            if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
            else clearTimeout(rafId);
            rafId = null;
        }
        lastTs = 0;
    }

    function cleanup() {
        stopLoop();
        if (ambientEngine) { ambientEngine.destroy(); ambientEngine = null; }
        Object.values(sorcRigs).forEach(r => { if (r && r.destroy) r.destroy(); });
        sorcRigs = {};
        battleElapsed = 0;
        if (stageEl && stageEl.parentNode) stageEl.remove();
        document.querySelectorAll('.battle-column-beam, .sorcerer-curse-bolt').forEach(el => el.remove());
        stageEl = null;
        state = null;
    }

    function getAliveTurretsCount() {
        return state ? state.turrets.filter(t => t.hp > 0).length : 0;
    }

    function ensureArenaDom() {
        if (!state) return;
        const board = document.getElementById('game-board');
        if (!board || !board.parentNode) return;

        if (!stageEl || !stageEl.isConnected) {
            stageEl = document.createElement('div');
            stageEl.id = 'battle-arena-stage';
            stageEl.className = 'battle-arena-stage battle-village-mode';
            stageEl.innerHTML = `
                <div class="battle-arena-header">
                    <span class="battle-title-pill" id="battle-hdr-title">${state.cfg.title}</span>
                    <span class="battle-counter-pill" id="battle-hdr-count">🛖 ${state.bastionHp} PV • 🧙‍♂️ ${state.sorcerers.length}</span>
                </div>
                <div class="battle-arena-viewport" id="battle-arena-viewport">
                    <div class="battle-village-ground" style="background-image:url('${SPRITES.villageBg}');"></div>
                    <div class="battle-bastion-unit" id="battle-bastion-unit">
                        <div class="battle-hp-bar bastion-hp-bar">
                            <div class="battle-hp-fill" id="battle-bastion-fill" style="width:100%;"></div>
                            <span class="battle-hp-text" id="battle-bastion-hp">${state.bastionHp}</span>
                        </div>
                        <img src="${SPRITES.caseRoyale}" alt="Grande Case Royale 3D" draggable="false">
                    </div>
                    <div class="battle-turrets-layer" id="battle-turrets-layer"></div>
                    <div class="battle-sorcerers-layer" id="battle-sorcerers-layer"></div>
                </div>
            `;
            board.parentNode.insertBefore(stageEl, board);

            const vp = stageEl.querySelector('#battle-arena-viewport');
            if (vp && window.DabaliPhysicsDiorama && typeof window.DabaliPhysicsDiorama.createVillageAmbient === 'function') {
                ambientEngine = window.DabaliPhysicsDiorama.createVillageAmbient(vp);
            }

            // Créer les DOM des Sorciers une seule fois (pilotés à 60 FPS en place !)
            const sorcLayer = stageEl.querySelector('#battle-sorcerers-layer');
            if (sorcLayer) {
                const use3D = Boolean(window.DabaliGLB3D && window.DabaliRig && typeof window.DabaliRig.createDomRig === 'function');
                if (use3D) window.DabaliGLB3D.preloadKeys(['sorcerer']);
                sorcLayer.innerHTML = state.sorcerers.map(s => `
                    <div class="battle-sorcerer-unit ${use3D ? 'has-rig-canvas' : ''}" id="battle-sorc-${s.id}" style="left:${s.x}%; top:${s.y}%;">
                        <span class="sorcerer-magic-ring" aria-hidden="true"></span>
                        <span class="sorcerer-status-tag" id="battle-sorc-tag-${s.id}"></span>
                        ${use3D ? '' : `<img src="${SPRITES.sorcerer}" alt="Sorcier Gardien 3D" draggable="false">`}
                    </div>
                `).join('');
                if (use3D) {
                    state.sorcerers.forEach(s => {
                        const el = stageEl.querySelector(`#battle-sorc-${s.id}`);
                        if (el) sorcRigs[s.id] = window.DabaliRig.createDomRig(el, 'sorcerer', { width: 52, height: 60 });
                    });
                }
            }
        }
    }

    function renderStructures() {
        if (!state) return;
        ensureArenaDom();
        if (!stageEl) return;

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
                ? `👑 CASES CONQUISES ! +${state.cfg.bonusTime}s • +${state.cfg.bonusMoves} COUPS ⚡`
                : state.cfg.title;
        }
        if (hdrCount) {
            hdrCount.textContent = state.won
                ? 'VICTOIRE 🏆'
                : `🛖 ${Math.max(0, state.bastionHp)} PV • 🛡️ ${getAliveTurretsCount()}`;
        }

        stageEl.classList.toggle('battle-won', state.won);

        if (turretsLayer) {
            turretsLayer.innerHTML = state.turrets.map(t => {
                if (t.hp <= 0) return `<div class="battle-turret-ruin" style="left:${t.x}%; top:${t.y}%;">💥</div>`;
            const pct = Math.max(0, Math.round((t.hp / Math.max(1, t.maxHp)) * 100));
            const dmgCls = pct <= 50 ? ' is-burning' : '';
            return `
                    <div class="battle-turret-unit${dmgCls}" data-turret-id="${t.id}" style="left:${t.x}%; top:${t.y}%;">
                        <div class="battle-hp-bar">
                            <div class="battle-hp-fill" style="width:${pct}%;"></div>
                            <span class="battle-hp-text">${t.hp}</span>
                        </div>
                        <img src="${SPRITES.caseHut}" alt="Case Gardienne 3D" draggable="false">
                        ${pct <= 50 ? '<span class="case-fire-badge">🔥</span>' : ''}
                    </div>
                `;
            }).join('');
        }

        const viewport = stageEl.querySelector('#battle-arena-viewport');
        if (state.won && viewport && !viewport.querySelector('.labyrinth-saved-overlay')) {
            const ov = document.createElement('div');
            ov.className = 'labyrinth-saved-overlay';
            ov.innerHTML = '<span>👑 VILLAGE LIBÉRÉ ! COFFRE ROYAL ACTIVÉ ⚡</span>';
            viewport.appendChild(ov);
        }
    }

    function syncSorcerersVisual() {
        if (!state || !stageEl) return;
        state.sorcerers.forEach(s => {
            const el = stageEl.querySelector(`#battle-sorc-${s.id}`);
            const tag = stageEl.querySelector(`#battle-sorc-tag-${s.id}`);
            if (!el) return;
            el.style.left = `${s.x.toFixed(2)}%`;
            el.style.top = `${s.y.toFixed(2)}%`;
            el.style.setProperty('--face-dir', String(s.dir));
            el.classList.toggle('is-stunned', s.stunTurns > 0);
            el.classList.toggle('is-hidden', state.won);
            if (tag) {
                const txt = s.stunTurns > 0 ? '💫' : '';
                if (tag.textContent !== txt) tag.textContent = txt;
            }
            const rig = sorcRigs[s.id];
            if (rig && !state.won) {
                rig.render({ t: battleElapsed, pose: s.stunTurns > 0 ? 'drown' : 'run', facing: s.dir, phase: s.id * 1.1 });
            }
        });
    }

    function stepBattleSimulation(dtSec) {
        if (!state || state.won) return;
        const dt = Math.max(0, Math.min(0.05, dtSec));
        battleElapsed += dt;

        // Patrouille autonome fluide 60 FPS des 2 à 3 Sorciers dans leurs zones devant les Cases !
        state.sorcerers.forEach(s => {
            if (s.stunTurns > 0) return;
            s.x += s.dir * s.speed * dt;
            if (s.x >= s.maxX) { s.x = s.maxX; s.dir = -1; }
            else if (s.x <= s.minX) { s.x = s.minX; s.dir = 1; }
        });

        syncSorcerersVisual();
        if (ambientEngine) ambientEngine.update(dt);
    }

    function startBattleLoop() {
        stopLoop();
        if (!state || state.won) return;
        const schedule = (cb) => {
            if (typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(cb);
            else rafId = setTimeout(() => cb(Date.now()), 16);
        };
        const tick = (ts) => {
            if (!state || state.won) { stopLoop(); return; }
            if (!lastTs) lastTs = ts;
            if (api && api.isGameActive && !api.isGameActive()) {
                lastTs = ts;
                schedule(tick);
                return;
            }
            const dt = (ts - lastTs) / 1000;
            lastTs = ts;
            stepBattleSimulation(dt);
            if (state && !state.won) schedule(tick);
        };
        schedule(tick);
    }

    function fireBeamBetween(startX, startY, endX, endY, color, isHeavy, extraClass = '') {
        try {
            if (window.DabaliVFX) {
                if (typeof window.DabaliVFX.laserBeam === 'function') window.DabaliVFX.laserBeam(startX, startY, endX, endY, color);
                if (typeof window.DabaliVFX.burst === 'function') window.DabaliVFX.burst(endX, endY, color, isHeavy ? 20 : 12);
            }
        } catch (_) {}

        const beam = document.createElement('div');
        beam.className = `battle-column-beam${isHeavy ? ' is-heavy' : ''}${extraClass ? ' ' + extraClass : ''}`;
        const dx = endX - startX;
        const dy = endY - startY;
        const dist = Math.hypot(dx, dy);
        const angleDeg = Math.atan2(dy, dx) * (180 / Math.PI);
        beam.style.left = `${startX}px`;
        beam.style.top = `${startY}px`;
        beam.style.width = `${dist.toFixed(1)}px`;
        beam.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`;
        beam.style.setProperty('--beam-color', color);
        document.body.appendChild(beam);
        setTimeout(() => { if (beam.parentNode) beam.remove(); }, 380);
    }

    function triggerSorcererCounterCurse(sorcerer, gridRect) {
        if (!stageEl || !api) return;
        const sEl = stageEl.querySelector(`#battle-sorc-${sorcerer.id}`);
        if (sEl) {
            sEl.classList.remove('is-casting');
            void sEl.offsetWidth;
            sEl.classList.add('is-casting');
            setTimeout(() => sEl.classList.remove('is-casting'), 450);
        }
        if (ambientEngine) ambientEngine.spawnShieldPulse(sorcerer.x, sorcerer.y, '#C026D3');

        // Renvoi d'un sort violet sur une tuile du plateau pour changer son ingrédient !
        const sRect = sEl ? sEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: 150, width: 30, height: 30 };
        const sx = sRect.left + sRect.width / 2;
        const sy = sRect.top + sRect.height / 2;

        if (typeof api.curseRandomNormalTile === 'function') {
            const mutated = api.curseRandomNormalTile();
            if (mutated) {
                const tx = gridRect.left + ((mutated.c + 0.5) / 8) * gridRect.width;
                const ty = gridRect.top + ((mutated.r + 0.5) / 8) * gridRect.height;
                fireBeamBetween(sx, sy, tx, ty, '#C026D3', true, 'sorcerer-curse-bolt');
                api.showFloatingText(sx, sy - 16, '🔮 BOMBE AVALÉE ! SORT RENVOYÉ !', '#E879F9');
                try {
                    if (window.DabaliAudioPro) window.DabaliAudioPro.playDjembe('slap', 0, 0.85);
                } catch (_) {}
            }
        }
    }

    function triggerBastionVictory() {
        if (!state || state.won || !api) return;
        state.won = true;
        state.bastionHp = 0;
        stopLoop();
        renderStructures();
        syncSorcerersVisual();

        const cfg = state.cfg;
        try {
            api.addBonusScore(cfg.rewardPts || 750);
            if (cfg.bonusMoves && api.addBonusMoves) api.addBonusMoves(cfg.bonusMoves);
            if (cfg.bonusTime && api.addBonusTime) api.addBonusTime(cfg.bonusTime);
            if (cfg.bonusSpecials && api.spawnBonusSpecialTiles) api.spawnBonusSpecialTiles(cfg.bonusSpecials);

            const rect = stageEl ? stageEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: 150, width: 0, height: 0 };
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            api.showFloatingText(cx, cy, `👑 CASES CONQUISES ! +${cfg.bonusTime}s • +${cfg.bonusMoves} COUPS ⚡`, '#FFD700');
            if (window.DabaliVFX) {
                if (typeof window.DabaliVFX.megaExplosion === 'function') window.DabaliVFX.megaExplosion(cx, cy, 1.35);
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

            // Créer 2 ou 3 Sorciers patrouilleurs répartis sur la largeur du village !
            const sorcerers = [];
            const count = cfg.sorcererCount || 2;
            const span = 84 / count;
            for (let i = 0; i < count; i++) {
                const minX = 8 + i * span;
                const maxX = Math.min(92, minX + span - 2);
                sorcerers.push({
                    id: i,
                    x: minX + (maxX - minX) * 0.5,
                    y: 89,
                    minX,
                    maxX,
                    dir: i % 2 === 0 ? 1 : -1,
                    speed: (cfg.sorcererSpeed || 20) + i * 2.5,
                    stunTurns: 0
                });
            }

            state = {
                level: lvl,
                cfg,
                bastionHp: cfg.bastionHp,
                turrets: cfg.turrets.map(t => ({ ...t, maxHp: t.hp })),
                sorcerers,
                absorbedCount: 0,
                won: false
            };
            renderStructures();
            syncSorcerersVisual();
            if (typeof window.updateTileSize === 'function') {
                setTimeout(() => window.updateTileSize(), 30);
            }
            startBattleLoop();
            return true;
        },

        onPlayerMoveResolved({ destroyedCells = [], comboCount = 1, usedSuperCombo = false } = {}) {
            if (!state || state.won || !api) return;

            // Décrémenter les tours d'étourdissement des Sorciers
            state.sorcerers.forEach(s => { if (s.stunTurns > 0) s.stunTurns--; });

            const colCounts = new Map();
            if (Array.isArray(destroyedCells) && destroyedCells.length > 0) {
                destroyedCells.forEach(cell => {
                    const c = Math.max(0, Math.min(7, Number(cell?.c) || 0));
                    colCounts.set(c, (colCounts.get(c) || 0) + 1);
                });
            } else {
                colCounts.set(3, 3);
            }

            const gridEl = document.getElementById('grid');
            const gridRect = gridEl ? gridEl.getBoundingClientRect() : { left: window.innerWidth * 0.1, top: window.innerHeight * 0.45, width: 320, height: 320 };
            const bastionEl = stageEl?.querySelector('#battle-bastion-unit');
            const isBreakerCombo = usedSuperCombo || comboCount >= 2;
            const mult = usedSuperCombo ? 1.65 : (comboCount >= 2 ? 1.25 : 1);

            let beamsFired = 0;
            let cursedThisTurn = false;

            colCounts.forEach((tilesInCol, col) => {
                const colPct = ((col + 0.5) / 8) * 100;
                const startX = gridRect.left + ((col + 0.5) / 8) * gridRect.width;
                const startY = gridRect.top + gridRect.height * 0.35;

                // Vérifier si un Sorcier actif patrouille devant cette colonne !
                const blockingSorc = state.sorcerers.find(s => s.stunTurns === 0 && Math.abs(s.x - colPct) <= 11.5);

                if (blockingSorc) {
                    if (isBreakerCombo) {
                        // Un Combo ×2 ou Super-Combo ÉTOURDIT le Sorcier pendant 2 tours et perce !
                        blockingSorc.stunTurns = 2;
                        if (ambientEngine) ambientEngine.spawnShieldPulse(blockingSorc.x, blockingSorc.y, '#FDE047');
                    } else {
                        // Le Sorcier AVALE la bombe et RENVOIE un sort sur la grille (max 1 sort par tour pour rester juste) !
                        state.absorbedCount += 1;
                        const sEl = stageEl?.querySelector(`#battle-sorc-${blockingSorc.id}`);
                        if (sEl && beamsFired < 5) {
                            const sr = sEl.getBoundingClientRect();
                            fireBeamBetween(startX, startY, sr.left + sr.width / 2, sr.top + sr.height / 2, '#A855F7', false);
                            beamsFired++;
                        }
                        if (!cursedThisTurn) {
                            cursedThisTurn = true;
                            triggerSorcererCounterCurse(blockingSorc, gridRect);
                        }
                        return; // Case protégée sur cette colonne !
                    }
                }

                const dmg = Math.max(2, Math.round(tilesInCol * mult * 1.4));
                const turret = state.turrets.find(t => t.hp > 0 && t.cols.includes(col));
                const beamColor = usedSuperCombo ? '#EF4444' : (comboCount >= 2 ? '#FFD700' : '#FB923C');

                if (turret) {
                    const tEl = stageEl?.querySelector(`.battle-turret-unit[data-turret-id="${turret.id}"]`);
                    if (tEl && beamsFired < 5) {
                        const tr = tEl.getBoundingClientRect();
                        fireBeamBetween(startX, startY, tr.left + tr.width / 2, tr.top + tr.height / 2, beamColor, isBreakerCombo);
                        beamsFired++;
                    }
                    const overflow = Math.max(0, dmg - turret.hp);
                    turret.hp = Math.max(0, turret.hp - dmg);
                    if (overflow > 0) state.bastionHp = Math.max(0, state.bastionHp - overflow);
                } else {
                    if (bastionEl && beamsFired < 5) {
                        const br = bastionEl.getBoundingClientRect();
                        fireBeamBetween(startX, startY, br.left + br.width / 2, br.top + br.height / 2, '#FFD700', isBreakerCombo);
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

            syncSorcerersVisual();
            if (state.bastionHp <= 0) triggerBastionVictory();
            else renderStructures();
        },

        _stepForTest(dtSec) { stepBattleSimulation(dtSec); },

        _getStateForTest() {
            return state ? {
                level: state.level,
                bastionHp: state.bastionHp,
                aliveTurrets: getAliveTurretsCount(),
                sorcerers: state.sorcerers.map(s => ({ id: s.id, x: s.x, stunTurns: s.stunTurns })),
                absorbedCount: state.absorbedCount,
                won: state.won
            } : null;
        },

        cleanup
    };
})();
