// ============================================================================
// DABALI GAME v6.4 — DIORAMA LABYRINTHE 3D MULTI-ÉTAGES « SAUVEZ LE CHEF ! »
// - Grande scène caverne 3D à 3 étages + escaliers en S au-dessus de la grille
// - Comètes d'énergie lumineuses (rouge/bleu/or) qui volent depuis les tuiles
//   cassées jusqu'aux murs de briques colorées et les font exploser !
// - Poursuite AUTOMATIQUE rapide & continue (Vague + Python 3D / Crabes 3D)
// - Chef 3D (+ Compagnon 3D aux niveaux 17+) qui monte d'étage en étage !
// - Coffre Bonus Sauvetage (+20s, +3 coups, +500 pts, 2 tuiles spéciales)
// - Mode Hardcore : si le poursuivant attrape le Chef -> Défaite immédiate !
// ============================================================================
(function () {
    'use strict';

    // Trajectoire calibrée au pixel près sur assets/rescue_cave_bg.jpg (3 étages en S)
    const LABYRINTH_PATH = [
        { p: 0,   x: 16, y: 89, dir: 1 },  // Cascade bas-gauche (départ vague / serpent)
        { p: 18,  x: 38, y: 89, dir: 1 },  // Départ Chef 3D sur la dalle Étage 1
        { p: 36,  x: 76, y: 89, dir: 1 },  // Bas de l'escalier droit
        { p: 45,  x: 84, y: 60, dir: -1 }, // Sommet escalier droit -> Étage 2
        { p: 66,  x: 24, y: 60, dir: -1 }, // Extrémité gauche Étage 2 -> bas escalier gauche
        { p: 75,  x: 17, y: 31, dir: 1 },  // Sommet escalier gauche -> Étage 3
        { p: 92,  x: 80, y: 31, dir: 1 },  // Devant la porte SORTIE en haut à droite
        { p: 100, x: 91, y: 24, dir: 1 }   // Sortie dans la lumière !
    ];

    // 3 murs de briques colorées répartis sur les 3 étages
    const WALL_SLOTS = [
        { id: 0, floor: 1, x: 67, y: 89, unlockChefP: 46 }, // Étage 1 (bas droite)
        { id: 1, floor: 2, x: 46, y: 60, unlockChefP: 76 }, // Étage 2 (milieu centre)
        { id: 2, floor: 3, x: 50, y: 31, unlockChefP: 98 }  // Étage 3 (haut centre)
    ];

    const RESCUE_LEVELS = {
        5:  {
            mode: 'flood_snake',
            title: 'SAUVEZ LE CHEF : CRUE & PYTHON !',
            caughtMessage: 'La crue et le Python 3D ont rattrapé le Chef dans la caverne ! Enchaîne vite les combos pour casser les briques !',
            wallHp: [2, 2, 2], // 6 briques réparties sur les 3 étages
            tickMs: 850,
            stepP: 0.95,       // Plus dynamique & continu (~19s de marge initiale + repoussement par combos)
            hasCompanion: false,
            rewardPts: 500,
            bonusTime: 20,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        8:  {
            mode: 'snake',
            title: 'SAUVEZ LE CHEF : PYTHON RAPIDE 3D !',
            caughtMessage: 'Le gros Python 3D a rattrapé le Chef dans le labyrinthe !',
            wallHp: [2, 2, 2],
            tickMs: 800,
            stepP: 1.05,
            hasCompanion: false,
            rewardPts: 500,
            bonusTime: 20,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        17: {
            mode: 'flood_crab',
            title: 'SAUVEZ LE DUO : MARÉE & CRABE 3D !',
            caughtMessage: 'La marée et le Crabe géant 3D ont rattrapé le Chef et son apprentie !',
            wallHp: [2, 3, 2],
            tickMs: 780,
            stepP: 1.08,
            hasCompanion: true,
            rewardPts: 600,
            bonusTime: 22,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        25: {
            mode: 'snake',
            title: 'SAUVEZ LE DUO : PYTHON DU BANCO !',
            caughtMessage: 'Le Python du Banco a rattrapé le Chef et son apprentie !',
            wallHp: [3, 3, 2],
            tickMs: 750,
            stepP: 1.15,
            hasCompanion: true,
            rewardPts: 650,
            bonusTime: 22,
            bonusMoves: 3,
            bonusSpecials: 3
        },
        26: {
            mode: 'flood_crab',
            title: 'SAUVEZ LE DUO : CRUE EXTRÊME !',
            caughtMessage: 'La crue extrême et les crabes ont submergé la caverne !',
            wallHp: [3, 3, 2],
            tickMs: 740,
            stepP: 1.18,
            hasCompanion: true,
            rewardPts: 650,
            bonusTime: 24,
            bonusMoves: 3,
            bonusSpecials: 3
        },
        29: {
            mode: 'flood_snake',
            title: 'SAUVEZ LE DUO : SERPENT ROYAL 3D !',
            caughtMessage: 'Le Serpent Royal et le tsunami ont rattrapé le duo avant la sortie !',
            wallHp: [3, 3, 3],
            tickMs: 700,
            stepP: 1.25,
            hasCompanion: true,
            rewardPts: 800,
            bonusTime: 25,
            bonusMoves: 4,
            bonusSpecials: 3
        }
    };

    const SPRITES = {
        chef: 'assets/sprites/chef_avatar_3d.png',
        companion: 'assets/sprites/companion_avatar_3d.png',
        snake: 'assets/sprites/snake_3d.png',
        crab: 'assets/sprites/crab_3d.png'
    };

    let stageEl = null;
    let chaseTimer = null;
    let state = null;
    let api = null;

    function isCorridorLevel() {
        // v6.4 : Le labyrinthe est un grand diorama 3D au-dessus de la grille -> la grille 8x8 reste entière !
        return false;
    }

    function isCorridorCell() {
        return false;
    }

    function isRescueLevel(lvl) {
        return Boolean(RESCUE_LEVELS[lvl]);
    }

    function stopChaseLoop() {
        if (chaseTimer) {
            clearInterval(chaseTimer);
            chaseTimer = null;
        }
    }

    function cleanup() {
        stopChaseLoop();
        if (stageEl && stageEl.parentNode) stageEl.remove();
        document.querySelectorAll('.rescue-energy-comet, .rescue-brick-debris').forEach(el => el.remove());
        stageEl = null;
        state = null;
    }

    function samplePath(progress) {
        const clamped = Math.max(0, Math.min(100, progress));
        for (let i = 0; i < LABYRINTH_PATH.length - 1; i++) {
            const a = LABYRINTH_PATH[i];
            const b = LABYRINTH_PATH[i + 1];
            if (clamped >= a.p && clamped <= b.p) {
                const span = Math.max(0.001, b.p - a.p);
                const t = (clamped - a.p) / span;
                return {
                    x: a.x + (b.x - a.x) * t,
                    y: a.y + (b.y - a.y) * t,
                    dir: b.dir
                };
            }
        }
        const last = LABYRINTH_PATH[LABYRINTH_PATH.length - 1];
        return { x: last.x, y: last.y, dir: last.dir };
    }

    function getActiveWallIndex() {
        if (!state) return -1;
        return state.walls.findIndex(hp => hp > 0);
    }

    function getTotalBricksLeft() {
        if (!state) return 0;
        return state.walls.reduce((sum, hp) => sum + Math.max(0, hp), 0);
    }

    function computeTargetChefP() {
        if (!state) return 22;
        if (state.saved) return 97;
        const activeIdx = getActiveWallIndex();
        if (activeIdx === -1) return 97;
        if (activeIdx === 0) {
            // Étage 1 : avance de 22 -> 31 à mesure que le mur 1 se fissure
            const maxHp = state.cfg.wallHp[0];
            const ratio = (maxHp - state.walls[0]) / Math.max(1, maxHp);
            return 22 + ratio * 10;
        }
        if (activeIdx === 1) {
            // Étage 2 : a grimpé l'escalier droit -> avance de 46 -> 56
            const maxHp = state.cfg.wallHp[1];
            const ratio = (maxHp - state.walls[1]) / Math.max(1, maxHp);
            return 47 + ratio * 9;
        }
        // Étage 3 : a grimpé l'escalier gauche -> avance de 76 -> 84
        const maxHp = state.cfg.wallHp[2];
        const ratio = (maxHp - state.walls[2]) / Math.max(1, maxHp);
        return 76 + ratio * 8;
    }

    function buildWallStackHtml(wallIdx, hp) {
        if (hp <= 0) return '';
        const slot = WALL_SLOTS[wallIdx];
        const colors = ['b-red', 'b-gold', 'b-blue', 'b-purple'];
        const rows = Math.min(4, Math.max(2, hp + 1));
        let bricks = '';
        for (let r = 0; r < rows; r++) {
            const c1 = colors[(wallIdx + r) % colors.length];
            const c2 = colors[(wallIdx + r + 2) % colors.length];
            bricks += `<div class="labyrinth-brick-row"><span class="labyrinth-brick ${c1}"></span><span class="labyrinth-brick ${c2}"></span></div>`;
        }
        return `
            <div class="labyrinth-brick-wall" data-wall-idx="${wallIdx}" style="left:${slot.x}%; top:${slot.y}%;">
                <div class="labyrinth-wall-badge">${hp}</div>
                ${bricks}
            </div>
        `;
    }

    function ensureStageDom() {
        if (!state) return;
        const board = document.getElementById('game-board');
        if (!board || !board.parentNode) return;

        if (!stageEl || !stageEl.isConnected) {
            stageEl = document.createElement('div');
            stageEl.id = 'rescue-diorama-stage';
            stageEl.className = `rescue-diorama-stage rescue-mode-${state.cfg.mode}`;

            const pursuerSprite = state.cfg.mode.includes('crab') ? SPRITES.crab : SPRITES.snake;
            const hasWave = state.cfg.mode.includes('flood');

            stageEl.innerHTML = `
                <div class="rescue-diorama-header">
                    <span class="rescue-title-pill" id="rescue-hdr-title">${state.cfg.title}</span>
                    <span class="rescue-counter" id="rescue-hdr-count">🧱 ${getTotalBricksLeft()} briques</span>
                </div>
                <div class="rescue-cave-viewport" id="rescue-cave-viewport">
                    <div class="rescue-cave-bg"></div>
                    ${hasWave ? '<div class="rescue-cave-water" id="rescue-cave-water"></div>' : ''}
                    <div class="rescue-cave-walls" id="rescue-cave-walls"></div>
                    <div class="rescue-cave-exit">SORTIE ➔</div>
                    <div class="rescue-actor rescue-pursuer" id="rescue-pursuer">
                        <img src="${pursuerSprite}" alt="Poursuivant 3D" draggable="false">
                    </div>
                    ${state.cfg.hasCompanion ? `
                        <div class="rescue-actor rescue-companion" id="rescue-companion">
                            <img src="${SPRITES.companion}" alt="Apprentie 3D" draggable="false">
                        </div>
                    ` : ''}
                    <div class="rescue-actor rescue-chef" id="rescue-chef">
                        <img src="${SPRITES.chef}" alt="Chef 3D" draggable="false">
                    </div>
                </div>
            `;
            board.parentNode.insertBefore(stageEl, board);
        }
    }

    function renderStage(animateSprint = false) {
        if (!state) return;
        ensureStageDom();
        if (!stageEl) return;

        const chefPt = samplePath(state.chefP);
        const pursuerPt = samplePath(state.pursuerP);
        const bricksLeft = getTotalBricksLeft();
        const gapP = state.chefP - state.pursuerP;
        const highDanger = !state.saved && !state.caught && gapP <= 12;

        stageEl.classList.toggle('rescue-saved', state.saved);
        stageEl.classList.toggle('rescue-danger-high', highDanger);

        const titleEl = stageEl.querySelector('#rescue-hdr-title');
        const countEl = stageEl.querySelector('#rescue-hdr-count');
        if (titleEl) {
            if (state.saved) {
                titleEl.textContent = '👑 CHEF SAUVÉ ! +20s • +3 COUPS • +2 ⚡';
            } else if (state.caught) {
                titleEl.textContent = '😱 LE CHEF A ÉTÉ ATTRAPÉ !';
            } else if (highDanger) {
                titleEl.textContent = '⚠️ VITE ! CASSE LES BRIQUES !';
            } else {
                titleEl.textContent = state.cfg.title;
            }
        }
        if (countEl) {
            countEl.textContent = state.saved ? 'SORTIE 🏆' : `🧱 ${bricksLeft} brique${bricksLeft > 1 ? 's' : ''}`;
        }

        // Mettre à jour les murs de briques colorées
        const wallsLayer = stageEl.querySelector('#rescue-cave-walls');
        if (wallsLayer) {
            let html = '';
            for (let i = 0; i < state.walls.length; i++) {
                html += buildWallStackHtml(i, state.walls[i]);
            }
            wallsLayer.innerHTML = html;
        }

        // Positionner le Chef 3D (+ direction gauche/droite automatique selon l'étage !)
        const chefEl = stageEl.querySelector('#rescue-chef');
        if (chefEl) {
            chefEl.style.left = `${chefPt.x.toFixed(1)}%`;
            chefEl.style.top = `${chefPt.y.toFixed(1)}%`;
            chefEl.style.setProperty('--face-dir', String(chefPt.dir));
            if (animateSprint) {
                chefEl.classList.remove('is-sprinting');
                void chefEl.offsetWidth;
                chefEl.classList.add('is-sprinting');
            }
        }

        // Positionner le Compagnon 3D (court juste devant/avec le Chef aux niveaux 17+)
        const compEl = stageEl.querySelector('#rescue-companion');
        if (compEl) {
            const compPt = samplePath(Math.min(100, state.chefP + 5.5));
            compEl.style.left = `${compPt.x.toFixed(1)}%`;
            compEl.style.top = `${compPt.y.toFixed(1)}%`;
            compEl.style.setProperty('--face-dir', String(compPt.dir));
        }

        // Positionner le poursuivant 3D (Serpent Python ou Crabe)
        const pursuerEl = stageEl.querySelector('#rescue-pursuer');
        if (pursuerEl) {
            pursuerEl.style.left = `${pursuerPt.x.toFixed(1)}%`;
            pursuerEl.style.top = `${pursuerPt.y.toFixed(1)}%`;
            pursuerEl.style.setProperty('--face-dir', String(pursuerPt.dir));
        }

        // Niveau de la Vague / Crue dans la caverne (monte visuellement avec pursuerP !)
        const waterEl = stageEl.querySelector('#rescue-cave-water');
        if (waterEl) {
            const waveWidthPct = Math.min(96, 26 + state.pursuerP * 1.15);
            const waveHeightPct = Math.min(72, 16 + Math.max(0, state.pursuerP - 10) * 0.72);
            waterEl.style.width = `${waveWidthPct.toFixed(1)}%`;
            waterEl.style.height = `${waveHeightPct.toFixed(1)}%`;
        }

        const viewport = stageEl.querySelector('#rescue-cave-viewport');
        if (state.saved && viewport && !viewport.querySelector('.labyrinth-saved-overlay')) {
            const ov = document.createElement('div');
            ov.className = 'labyrinth-saved-overlay';
            ov.innerHTML = `<span>👑 CHEF SAUVÉ ! COFFRE BONUS ACTIVÉ ⚡</span>`;
            viewport.appendChild(ov);
        }
    }

    // COMÈTES D'ÉNERGIE LUMINEUSES (des tuiles cassées en bas -> vers les briques en haut !)
    function launchEnergyComets(destroyedCells, targetWallIdx, cometCount = 3, onImpact) {
        const viewport = stageEl?.querySelector('#rescue-cave-viewport');
        const wallEl = stageEl?.querySelector(`.labyrinth-brick-wall[data-wall-idx="${targetWallIdx}"]`);
        const targetAnchor = wallEl || viewport;
        if (!targetAnchor) {
            if (onImpact) onImpact();
            return;
        }

        const tgtRect = targetAnchor.getBoundingClientRect();
        const endX = tgtRect.left + tgtRect.width / 2;
        const endY = tgtRect.top + tgtRect.height / 2;

        // Trouver des points de départ réels depuis les tuiles cassées en bas (ou centre de grille)
        const boardRect = document.getElementById('grid')?.getBoundingClientRect()
            || { left: window.innerWidth * 0.25, top: window.innerHeight * 0.55, width: 220, height: 220 };
        const colors = [
            { core: '#FFF7ED', glow: '#EF4444', trail: '#FF5722' }, // Rouge Piment
            { core: '#F0F9FF', glow: '#38BDF8', trail: '#0284C7' }, // Bleu Poisson
            { core: '#FEFCE8', glow: '#FFD700', trail: '#F59E0B' }  // Or Attiéké
        ];

        const count = Math.max(1, Math.min(5, cometCount));
        for (let i = 0; i < count; i++) {
            const cell = Array.isArray(destroyedCells) && destroyedCells[i] ? destroyedCells[i] : null;
            const startX = cell
                ? boardRect.left + ((cell.c + 0.5) / 8) * boardRect.width
                : boardRect.left + (0.2 + Math.random() * 0.6) * boardRect.width;
            const startY = cell
                ? boardRect.top + ((cell.r + 0.5) / 8) * boardRect.height
                : boardRect.top + (0.25 + Math.random() * 0.45) * boardRect.height;

            const pal = colors[i % colors.length];
            const comet = document.createElement('div');
            comet.className = 'rescue-energy-comet';
            comet.style.left = `${startX}px`;
            comet.style.top = `${startY}px`;
            comet.style.setProperty('--comet-core', pal.core);
            comet.style.setProperty('--comet-glow', pal.glow);
            comet.style.setProperty('--comet-trail', pal.trail);
            document.body.appendChild(comet);

            const midX = (startX + endX) / 2 + (i % 2 === 0 ? 45 : -45);
            const midY = (startY + endY) / 2 - 20;
            const delay = i * 65;

            if (typeof comet.animate === 'function') {
                const anim = comet.animate([
                    { transform: 'translate3d(0, 0, 0) scale(0.7)', opacity: 0.9 },
                    { transform: `translate3d(${midX - startX}px, ${midY - startY}px, 0) scale(1.35)`, opacity: 1, offset: 0.5 },
                    { transform: `translate3d(${endX - startX}px, ${endY - startY}px, 0) scale(0.95)`, opacity: 1 }
                ], {
                    duration: 420,
                    delay,
                    easing: 'cubic-bezier(0.22, 0.8, 0.36, 1)'
                });
                anim.onfinish = () => {
                    comet.remove();
                    if (i === 0) spawnBrickDebris(endX, endY);
                };
            } else {
                setTimeout(() => comet.remove(), 420 + delay);
            }
        }

        setTimeout(() => {
            if (stageEl) {
                stageEl.classList.remove('diorama-hit');
                void stageEl.offsetWidth;
                stageEl.classList.add('diorama-hit');
                setTimeout(() => stageEl?.classList.remove('diorama-hit'), 260);
            }
            if (onImpact) onImpact();
        }, 410);
    }

    function spawnBrickDebris(cx, cy) {
        const brickColors = ['#EF4444', '#F59E0B', '#3B82F6', '#A855F7', '#FDE047'];
        for (let i = 0; i < 8; i++) {
            const p = document.createElement('div');
            p.className = 'rescue-brick-debris';
            const angle = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
            const dist = 24 + Math.random() * 34;
            p.style.left = `${cx}px`;
            p.style.top = `${cy}px`;
            p.style.background = brickColors[i % brickColors.length];
            p.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
            p.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
            document.body.appendChild(p);
            setTimeout(() => p.remove(), 500);
        }
        if (window.DabaliVFX) window.DabaliVFX.burst(cx, cy, '#FFD700', 14);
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

            // Avancement automatique rapide & fluide le long des 3 étages !
            state.pursuerP = Math.min(96, Number((state.pursuerP + state.cfg.stepP).toFixed(2)));
            renderStage(false);

            // MODE HARDCORE (Choix 2) : si le poursuivant rattrape le Chef -> Défaite immédiate !
            if (state.pursuerP >= state.chefP - 3.5) {
                state.caught = true;
                stopChaseLoop();
                renderStage(false);

                const rect = stageEl ? stageEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: 160, width: 0, height: 0 };
                api.showFloatingText(rect.left + rect.width / 2, rect.top + 60, '😱 CHEF ATTRAPÉ !', '#EF4444');
                if (window.DabaliVFX) window.DabaliVFX.burst(rect.left + rect.width / 2, rect.top + 80, '#EF4444', 26);
                if (api.triggerRescueFailure) {
                    api.triggerRescueFailure(state.cfg.caughtMessage);
                }
            }
        }, state.cfg.tickMs || 820);
    }

    function triggerChefSavedRewards() {
        if (!state || !api) return;
        state.saved = true;
        state.chefP = 97;
        stopChaseLoop();
        renderStage(true);

        const cfg = state.cfg;
        api.addBonusScore(cfg.rewardPts || 500);
        if (cfg.bonusMoves && api.addBonusMoves) api.addBonusMoves(cfg.bonusMoves);
        if (cfg.bonusTime && api.addBonusTime) api.addBonusTime(cfg.bonusTime);
        if (cfg.bonusSpecials && api.spawnBonusSpecialTiles) api.spawnBonusSpecialTiles(cfg.bonusSpecials);

        const rect = stageEl ? stageEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: 150, width: 0, height: 0 };
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        api.showFloatingText(cx, cy, `👑 CHEF SAUVÉ ! +${cfg.bonusTime}s • +${cfg.bonusMoves} COUPS • +${cfg.bonusSpecials} ⚡`, '#00FF7F');
        if (window.DabaliVFX) {
            window.DabaliVFX.burst(cx, cy, '#FFD700', 38);
            window.DabaliVFX.victoryConfetti();
        }
        if (window.DabaliAudioPro) window.DabaliAudioPro.playDjembeRoll('victory');
    }

    window.DabaliRescue = {
        getConfigForLevel(lvl) {
            return RESCUE_LEVELS[lvl] || null;
        },

        isRescueLevel,
        isCorridorLevel,
        isCorridorCell,

        initForLevel(lvl, helpers) {
            cleanup();
            const cfg = RESCUE_LEVELS[lvl];
            if (!cfg) return false;
            api = helpers;
            state = {
                cfg,
                walls: [...cfg.wallHp],
                chefP: 22,
                pursuerP: 2,
                saved: false,
                caught: false
            };
            renderStage(false);
            if (typeof window.updateTileSize === 'function') {
                setTimeout(() => window.updateTileSize(), 30);
            }
            startChaseLoop();
            return true;
        },

        onPlayerMoveResolved({ destroyedCells = [], comboCount = 1, usedSuperCombo = false } = {}) {
            if (!state || state.saved || state.caught || !api) return;

            const activeIdx = getActiveWallIndex();
            if (activeIdx === -1) return;

            // Puissance des comètes selon la taille du match / combo !
            let damage = 1;
            let cometCount = 2;
            if (usedSuperCombo) {
                damage = 3;
                cometCount = 5;
            } else if (comboCount >= 2 || destroyedCells.length >= 4) {
                damage = 2;
                cometCount = 4;
            }

            const applyBrickDamage = () => {
                if (!state || state.saved || state.caught) return;
                let rem = damage;
                for (let i = 0; i < state.walls.length && rem > 0; i++) {
                    if (state.walls[i] > 0) {
                        const hit = Math.min(state.walls[i], rem);
                        state.walls[i] -= hit;
                        rem -= hit;
                    }
                }

                // Les combos repoussent brièvement le poursuivant !
                if (usedSuperCombo || comboCount >= 2) {
                    state.pursuerP = Math.max(2, Number((state.pursuerP - (usedSuperCombo ? 10 : 6)).toFixed(2)));
                }

                state.chefP = computeTargetChefP();

                if (getTotalBricksLeft() <= 0) {
                    triggerChefSavedRewards();
                    return;
                }
                renderStage(true);
            };

            launchEnergyComets(destroyedCells, activeIdx, cometCount, applyBrickDamage);
        },

        reposition() {
            // Responsive 100% pourcentages dans #rescue-cave-viewport
        },

        cleanup
    };
})();
