// ============================================================================
// DABALI GAME v6.6 — MOTEUR 3D VIVANT 60 FPS « SAUVEZ LE CHEF ! »
// - 6 obstacles variés en quinconce sur 3 étages (briques, bois, pierre, porte)
//   sans aucun chevauchement ni badge coupé !
// - Avancée organique 60 FPS réaliste : ondulation/élans du serpent & croco,
//   roulis + secousses du rocher, vol en 8 de la guêpe, crête d'eau/lave animée,
//   Chef collé devant chaque obstacle puis sprint & escaliers en S !
// - Hitbox calibrée sur l'avant du poursuivant + morsure/choc au premier plan
// - Mode Hardcore INFAILLIBLE : arrêt immédiat garanti au moindre contact !
// - Pause 100% étanche : fige l'horloge delta-time à la milliseconde près.
// ============================================================================
(function () {
    'use strict';

    // Trajectoire calibrée sur assets/rescue_cave_bg.jpg (3 étages en S)
    const LABYRINTH_PATH = [
        { p: 0,   x: 13, y: 89, dir: 1 },  // Cascade bas-gauche (départ poursuivant)
        { p: 18,  x: 38, y: 89, dir: 1 },  // Dalle Étage 1 gauche
        { p: 36,  x: 76, y: 89, dir: 1 },  // Bas de l'escalier droit
        { p: 45,  x: 84, y: 61, dir: -1 }, // Sommet escalier droit -> Étage 2
        { p: 66,  x: 24, y: 61, dir: -1 }, // Extrémité gauche Étage 2 -> bas escalier gauche
        { p: 75,  x: 17, y: 33, dir: 1 },  // Sommet escalier gauche -> Étage 3
        { p: 92,  x: 80, y: 33, dir: 1 },  // Devant la porte SORTIE en haut à droite
        { p: 100, x: 91, y: 26, dir: 1 }   // Sortie dans la lumière !
    ];

    // 9 obstacles distincts échelonnés en quinconce sur les 3 couloirs (3 par étage, 0 chevauchement !)
    const WALL_SLOTS = [
        { id: 0, floor: 1, kind: 'bricks', x: 43, y: 89, startChefP: 18,   stopChefP: 20 },
        { id: 1, floor: 1, kind: 'wood',   x: 58, y: 89, startChefP: 24.5, stopChefP: 26.5 },
        { id: 2, floor: 1, kind: 'stone',  x: 73, y: 89, startChefP: 31,   stopChefP: 33 },
        { id: 3, floor: 2, kind: 'stone',  x: 70, y: 61, startChefP: 47.5, stopChefP: 49.5 },
        { id: 4, floor: 2, kind: 'bricks', x: 51, y: 61, startChefP: 54,   stopChefP: 56 },
        { id: 5, floor: 2, kind: 'wood',   x: 32, y: 61, startChefP: 60.5, stopChefP: 62.5 },
        { id: 6, floor: 3, kind: 'bricks', x: 32, y: 33, startChefP: 77,   stopChefP: 79 },
        { id: 7, floor: 3, kind: 'stone',  x: 52, y: 33, startChefP: 82.5, stopChefP: 84.5 },
        { id: 8, floor: 3, kind: 'gate',   x: 71, y: 33, startChefP: 87.5, stopChefP: 90 }
    ];

    // Décalage visuel entre le centre du sprite et sa tête/bord avant (pour éviter le recouvrement)
    const PURSUER_VISUAL_LAG = {
        snake: 4.8,
        crocodile: 3.6,
        crab: 2.2,
        boulder: 2.4,
        wasp: 2.6,
        tornado: 2.0
    };

    // 8 niveaux de sauvetage ENDURANCE calibrés (90 -> 145 briques réparties sur 9 obstacles / 3 couloirs !)
    const RESCUE_LEVELS = {
        5: {
            mode: 'flood_snake',
            pursuerType: 'snake',
            hazard: 'water',
            title: 'SAUVEZ LE CHEF : CRUE & PYTHON 3D !',
            caughtMessage: 'La crue et le Python 3D ont rattrapé le Chef dans le labyrinthe ! Enchaîne les combos pour briser les 9 obstacles !',
            wallHp: [8, 9, 10, 10, 10, 10, 11, 11, 11], // 90 briques
            speedPerSec: 0.72,
            hasCompanion: false,
            rewardPts: 600,
            bonusTime: 20,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        8: {
            mode: 'boulder',
            pursuerType: 'boulder',
            hazard: 'none',
            title: 'SAUVEZ LE CHEF : ROCHER GÉANT 3D !',
            caughtMessage: 'Le Rocher Géant 3D a écrasé le Chef dans la galerie ! Casse les tuiles plus vite pour libérer les 9 passages !',
            wallHp: [9, 10, 10, 11, 11, 11, 12, 12, 12], // 98 briques
            speedPerSec: 0.77,
            hasCompanion: false,
            rewardPts: 650,
            bonusTime: 20,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        12: {
            mode: 'flood_croc',
            pursuerType: 'crocodile',
            hazard: 'water',
            title: 'SAUVEZ LE CHEF : CROCODILE 3D !',
            caughtMessage: 'Le Crocodile 3D de la lagune a attrapé le Chef ! Enchaîne les combos pour le repousser !',
            wallHp: [10, 11, 11, 12, 12, 12, 12, 13, 13], // 106 briques
            speedPerSec: 0.82,
            hasCompanion: false,
            rewardPts: 700,
            bonusTime: 22,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        17: {
            mode: 'flood_crab',
            pursuerType: 'crab',
            hazard: 'water',
            title: 'SAUVEZ LE DUO : MARÉE & CRABE 3D !',
            caughtMessage: 'La marée et le Crabe Géant 3D ont rattrapé le Chef et son apprentie !',
            wallHp: [11, 12, 12, 12, 13, 13, 13, 14, 14], // 114 briques
            speedPerSec: 0.86,
            hasCompanion: true,
            rewardPts: 750,
            bonusTime: 22,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        21: {
            mode: 'wasp_swarm',
            pursuerType: 'wasp',
            hazard: 'none',
            title: 'SAUVEZ LE DUO : GUÊPE GÉANTE 3D !',
            caughtMessage: 'La Guêpe Géante 3D a rattrapé le duo dans le labyrinthe !',
            wallHp: [12, 13, 13, 13, 14, 14, 14, 14, 15], // 122 briques
            speedPerSec: 0.90,
            hasCompanion: true,
            rewardPts: 800,
            bonusTime: 22,
            bonusMoves: 3,
            bonusSpecials: 3
        },
        25: {
            mode: 'lava_snake',
            pursuerType: 'snake',
            hazard: 'lava',
            title: 'SAUVEZ LE DUO : LAVE & SERPENT DE FEU !',
            caughtMessage: 'La coulée de lave et le Serpent de Feu ont englouti le Chef et son apprentie !',
            wallHp: [13, 14, 14, 14, 14, 15, 15, 15, 16], // 130 briques
            speedPerSec: 0.94,
            hasCompanion: true,
            rewardPts: 850,
            bonusTime: 24,
            bonusMoves: 3,
            bonusSpecials: 3
        },
        26: {
            mode: 'tornado_electric',
            pursuerType: 'tornado',
            hazard: 'none',
            title: 'SAUVEZ LE DUO : TORNADE ÉLECTRIQUE !',
            caughtMessage: 'La Tornade Électrique 3D a aspiré le duo avant la sortie !',
            wallHp: [14, 14, 15, 15, 15, 15, 16, 16, 16], // 136 briques
            speedPerSec: 0.98,
            hasCompanion: true,
            rewardPts: 900,
            bonusTime: 24,
            bonusMoves: 3,
            bonusSpecials: 3
        },
        29: {
            mode: 'tsunami_snake',
            pursuerType: 'snake',
            hazard: 'water',
            title: 'SAUVEZ LE DUO : TSUNAMI & PYTHON ROYAL !',
            caughtMessage: 'Le Tsunami et le Python Royal ont rattrapé le duo juste avant la sortie !',
            wallHp: [15, 15, 16, 16, 16, 16, 17, 17, 17], // 145 briques
            speedPerSec: 1.04,
            hasCompanion: true,
            rewardPts: 1000,
            bonusTime: 25,
            bonusMoves: 4,
            bonusSpecials: 3
        }
    };

    const SPRITES = {
        chef: 'assets/sprites/chef_avatar_3d.png',
        companion: 'assets/sprites/companion_avatar_3d.png',
        snake: 'assets/sprites/snake_3d.png',
        crab: 'assets/sprites/crab_3d.png',
        boulder: 'assets/sprites/boulder_3d.png',
        crocodile: 'assets/sprites/crocodile_3d.png',
        wasp: 'assets/sprites/wasp_3d.png'
    };

    const CATCH_GAP_P = 3.0;
    const DANGER_WARN_GAP_P = 14;
    const DANGER_PANIC_GAP_P = 8;
    const CHEF_RUN_SPEED = 29;

    let stageEl = null;
    let dom = null;
    let rafId = null;
    let lastFrameTs = 0;
    let state = null;
    let api = null;

    function isCorridorLevel() {
        return false;
    }

    function isCorridorCell() {
        return false;
    }

    function isRescueLevel(lvl) {
        return Boolean(RESCUE_LEVELS[lvl]);
    }

    function stopAnimationLoop() {
        if (rafId !== null) {
            if (typeof cancelAnimationFrame === 'function') {
                cancelAnimationFrame(rafId);
            } else {
                clearTimeout(rafId);
            }
            rafId = null;
        }
        lastFrameTs = 0;
    }

    function cleanup() {
        stopAnimationLoop();
        if (stageEl && stageEl.parentNode) stageEl.remove();
        document.querySelectorAll('.rescue-energy-comet, .rescue-brick-debris').forEach(el => el.remove());
        stageEl = null;
        dom = null;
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
                const dy = b.y - a.y;
                return {
                    x: a.x + (b.x - a.x) * t,
                    y: a.y + dy * t,
                    dir: b.dir,
                    isStairs: Math.abs(dy) > 4
                };
            }
        }
        const last = LABYRINTH_PATH[LABYRINTH_PATH.length - 1];
        return { x: last.x, y: last.y, dir: last.dir, isStairs: false };
    }

    function getActiveWallIndex() {
        if (!state) return -1;
        return state.walls.findIndex(hp => hp > 0);
    }

    function getTotalBricksLeft() {
        if (!state) return 0;
        return state.walls.reduce((sum, hp) => sum + Math.max(0, hp), 0);
    }

    function getRemainingObstaclesCount() {
        if (!state) return 0;
        return state.walls.filter(hp => hp > 0).length;
    }

    function computeTargetChefP() {
        if (!state) return 18;
        if (state.saved || state.escaping) return 99;
        const activeIdx = getActiveWallIndex();
        if (activeIdx === -1) return 99;
        const slot = WALL_SLOTS[activeIdx];
        const maxHp = Math.max(1, state.cfg.wallHp[activeIdx]);
        const ratio = Math.max(0, Math.min(1, (maxHp - state.walls[activeIdx]) / maxHp));
        return slot.startChefP + ratio * (slot.stopChefP - slot.startChefP);
    }

    function buildWallStackHtml(wallIdx, hp, maxHp) {
        if (hp <= 0) return '';
        const slot = WALL_SLOTS[wallIdx];
        const ratio = hp / Math.max(1, maxHp);
        const rows = Math.max(1, Math.min(4, Math.ceil(ratio * 4)));
        const crackedClass = ratio <= 0.45 ? ' is-cracked' : '';
        const activeClass = wallIdx === getActiveWallIndex() ? ' is-active-wall' : '';

        let inner = '';
        if (slot.kind === 'wood') {
            for (let r = 0; r < rows; r++) {
                inner += '<div class="labyrinth-wood-plank"><span></span><span></span></div>';
            }
        } else if (slot.kind === 'stone') {
            for (let r = 0; r < rows; r++) {
                inner += '<div class="labyrinth-brick-row"><span class="labyrinth-stone-block"></span><span class="labyrinth-stone-block"></span></div>';
            }
        } else if (slot.kind === 'gate') {
            inner = `
                <div class="labyrinth-gate-bars">
                    <span></span><span></span><span></span>
                    <em class="labyrinth-gate-lock">🔒</em>
                </div>
            `;
        } else {
            const colors = ['b-red', 'b-gold', 'b-blue', 'b-purple'];
            for (let r = 0; r < rows; r++) {
                const c1 = colors[(wallIdx + r) % colors.length];
                const c2 = colors[(wallIdx + r + 2) % colors.length];
                inner += `<div class="labyrinth-brick-row"><span class="labyrinth-brick ${c1}"></span><span class="labyrinth-brick ${c2}"></span></div>`;
            }
        }

        return `
            <div class="labyrinth-brick-wall wall-kind-${slot.kind}${crackedClass}${activeClass}" data-wall-idx="${wallIdx}" style="left:${slot.x}%; top:${slot.y}%;">
                <div class="labyrinth-wall-badge">${hp}</div>
                ${inner}
            </div>
        `;
    }

    function buildHazardHtml(hazard) {
        if (hazard !== 'water' && hazard !== 'lava') return '';
        const isLava = hazard === 'lava';
        const crestColor = isLava ? '#FEF08A' : '#E0F2FE';
        const bodyClass = isLava ? 'rescue-cave-lava' : 'rescue-cave-water';
        return `
            <div class="${bodyClass}" id="rescue-cave-hazard">
                <svg class="hazard-wave-crest" viewBox="0 0 120 14" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M0,7 Q15,1 30,7 T60,7 T90,7 T120,7 L120,14 L0,14 Z" fill="${crestColor}" fill-opacity="0.88"></path>
                </svg>
            </div>
        `;
    }

    function buildPursuerInnerHtml(cfg) {
        if (cfg.pursuerType === 'tornado') {
            return `
                <div class="actor-shadow actor-shadow-tornado"></div>
                <div class="rescue-tornado-vortex" aria-label="Tornade électrique 3D">
                    <span class="tornado-ring r1"></span>
                    <span class="tornado-ring r2"></span>
                    <span class="tornado-ring r3"></span>
                    <span class="tornado-ring r4"></span>
                    <span class="tornado-spark">⚡</span>
                </div>
            `;
        }
        const spriteSrc = SPRITES[cfg.pursuerType] || SPRITES.snake;
        return `
            <div class="actor-shadow actor-shadow-${cfg.pursuerType}"></div>
            <img src="${spriteSrc}" alt="Poursuivant 3D" draggable="false">
        `;
    }

    function ensureStageDom() {
        if (!state) return;
        const board = document.getElementById('game-board');
        if (!board || !board.parentNode) return;

        if (!stageEl || !stageEl.isConnected) {
            stageEl = document.createElement('div');
            stageEl.id = 'rescue-diorama-stage';
            stageEl.className = `rescue-diorama-stage rescue-mode-${state.cfg.mode} pursuer-type-${state.cfg.pursuerType}`;

            stageEl.innerHTML = `
                <div class="rescue-diorama-header">
                    <span class="rescue-title-pill" id="rescue-hdr-title">${state.cfg.title}</span>
                    <span class="rescue-counter" id="rescue-hdr-count">🧱 ${getRemainingObstaclesCount()}/${state.walls.length} • ${getTotalBricksLeft()}</span>
                </div>
                <div class="rescue-cave-viewport" id="rescue-cave-viewport">
                    <div class="rescue-cave-bg"></div>
                    ${buildHazardHtml(state.cfg.hazard)}
                    <div class="rescue-cave-walls" id="rescue-cave-walls"></div>
                    <div class="rescue-dust-layer" id="rescue-dust-layer"></div>
                    <div class="rescue-cave-exit">SORTIE ➔</div>
                    <div class="rescue-actor rescue-pursuer pursuer-${state.cfg.pursuerType}" id="rescue-pursuer">
                        ${buildPursuerInnerHtml(state.cfg)}
                    </div>
                    ${state.cfg.hasCompanion ? `
                        <div class="rescue-actor rescue-companion" id="rescue-companion">
                            <div class="actor-shadow"></div>
                            <img src="${SPRITES.companion}" alt="Apprentie 3D" draggable="false">
                        </div>
                    ` : ''}
                    <div class="rescue-actor rescue-chef" id="rescue-chef">
                        <div class="chef-emotion-bubble" id="rescue-chef-emotion"></div>
                        <div class="actor-shadow"></div>
                        <img src="${SPRITES.chef}" alt="Chef 3D" draggable="false">
                    </div>
                    <div class="cave-danger-vignette" id="rescue-danger-vignette"></div>
                </div>
            `;
            board.parentNode.insertBefore(stageEl, board);

            dom = {
                hdrTitle: stageEl.querySelector('#rescue-hdr-title'),
                hdrCount: stageEl.querySelector('#rescue-hdr-count'),
                viewport: stageEl.querySelector('#rescue-cave-viewport'),
                walls: stageEl.querySelector('#rescue-cave-walls'),
                dustLayer: stageEl.querySelector('#rescue-dust-layer'),
                hazard: stageEl.querySelector('#rescue-cave-hazard'),
                pursuer: stageEl.querySelector('#rescue-pursuer'),
                companion: stageEl.querySelector('#rescue-companion'),
                chef: stageEl.querySelector('#rescue-chef'),
                emotion: stageEl.querySelector('#rescue-chef-emotion'),
                vignette: stageEl.querySelector('#rescue-danger-vignette')
            };
        }
    }

    function renderWallsAndCounter() {
        if (!state || !dom) return;
        const bricksLeft = getTotalBricksLeft();
        const obsLeft = getRemainingObstaclesCount();
        if (dom.hdrCount) {
            dom.hdrCount.textContent = (state.saved || state.escaping)
                ? 'SORTIE 🏆'
                : `🧱 ${obsLeft}/${state.walls.length} • ${bricksLeft}`;
        }
        if (dom.walls) {
            let html = '';
            for (let i = 0; i < state.walls.length; i++) {
                html += buildWallStackHtml(i, state.walls[i], state.cfg.wallHp[i]);
            }
            dom.walls.innerHTML = html;
        }
    }

    function spawnDustPuff(xPct, yPct, kind = 'chef') {
        if (!dom || !dom.dustLayer) return;
        const puff = document.createElement('span');
        puff.className = `chef-dust-puff dust-${kind}`;
        puff.style.left = `${xPct.toFixed(1)}%`;
        puff.style.top = `${(yPct - 1.5).toFixed(1)}%`;
        dom.dustLayer.appendChild(puff);
        setTimeout(() => {
            if (puff.parentNode) puff.remove();
        }, 420);
    }

    function syncVisualFrame(dtSec) {
        if (!state || !dom || !stageEl) return;

        const t = state.elapsedSec;
        const chefPt = samplePath(state.visualChefP);
        // Position visuelle du poursuivant reculée de son déport avant pour que sa TÊTE morde exactement le Chef !
        const lag = PURSUER_VISUAL_LAG[state.cfg.pursuerType] || 2.5;
        const visualPursuerP = state.caught
            ? Math.max(0, state.visualChefP - lag * 0.55)
            : Math.max(0, state.pursuerP - lag * 0.65);
        const pursuerPt = samplePath(visualPursuerP);

        const gapP = state.visualChefP - state.pursuerP;
        const activeWallIdx = getActiveWallIndex();
        const isRunning = !state.caught && Math.abs(state.targetChefP - state.visualChefP) > 0.3;
        const isPushing = !state.saved && !state.escaping && !state.caught && !isRunning && activeWallIdx >= 0;
        const isWarn = !state.saved && !state.escaping && !state.caught && gapP <= DANGER_WARN_GAP_P;
        const isPanic = !state.saved && !state.escaping && !state.caught && gapP <= DANGER_PANIC_GAP_P;

        stageEl.classList.toggle('rescue-saved', state.saved);
        stageEl.classList.toggle('rescue-caught', state.caught);
        stageEl.classList.toggle('rescue-danger-high', isWarn);
        stageEl.classList.toggle('rescue-danger-critical', isPanic);

        if (dom.hdrTitle) {
            let desiredTitle = state.cfg.title;
            if (state.saved) {
                desiredTitle = `👑 CHEF SAUVÉ ! +${state.cfg.bonusTime}s • +${state.cfg.bonusMoves} COUPS • +${state.cfg.bonusSpecials} ⚡`;
            } else if (state.escaping) {
                desiredTitle = '🏃‍♂️ VOIE LIBRE ! LE CHEF FILE VERS LA SORTIE !';
            } else if (state.caught) {
                desiredTitle = '😱 LE CHEF A ÉTÉ ATTRAPÉ !';
            } else if (isPanic) {
                desiredTitle = '🚨 DANGER IMMINENT ! CASSE VITE LES TUILES !';
            } else if (isWarn) {
                desiredTitle = '⚠️ VITE ! LE DANGER ARRIVE SUR LE CHEF !';
            }
            if (dom.hdrTitle.textContent !== desiredTitle) {
                dom.hdrTitle.textContent = desiredTitle;
            }
        }

        if (dom.vignette) {
            const intensity = state.caught
                ? 0.95
                : (isWarn ? Math.max(0.22, Math.min(0.92, (DANGER_WARN_GAP_P - gapP) / (DANGER_WARN_GAP_P - CATCH_GAP_P))) : 0);
            dom.vignette.style.opacity = intensity.toFixed(2);
        }

        // Mouvement organique 60 FPS du Chef 3D (foulées réelles, escalier, poussée, recul impact)
        if (dom.chef) {
            const strideY = isRunning ? -Math.abs(Math.sin(t * 16)) * 4.5 : (isPushing ? Math.sin(t * 11) * 1.1 : 0);
            const pushX = isPushing ? Math.sin(t * 11) * 1.8 * chefPt.dir : 0;
            dom.chef.style.left = `${chefPt.x.toFixed(2)}%`;
            dom.chef.style.top = `${chefPt.y.toFixed(2)}%`;
            dom.chef.style.setProperty('--face-dir', String(chefPt.dir));
            dom.chef.style.setProperty('--dyn-x', `${pushX.toFixed(1)}px`);
            dom.chef.style.setProperty('--dyn-y', `${strideY.toFixed(1)}px`);
            dom.chef.classList.toggle('is-running', isRunning);
            dom.chef.classList.toggle('is-climbing', isRunning && chefPt.isStairs);
            dom.chef.classList.toggle('is-pushing', isPushing);
            dom.chef.classList.toggle('is-panicking', isWarn);
            dom.chef.classList.toggle('is-caught', state.caught);

            if (dom.emotion) {
                const emo = state.saved || state.escaping
                    ? '🎉'
                    : (state.caught ? '💥' : (isPanic ? '😱 VITE !' : (isWarn ? '💦' : '')));
                if (dom.emotion.textContent !== emo) {
                    dom.emotion.textContent = emo;
                }
                dom.emotion.classList.toggle('visible', emo.length > 0);
            }
        }

        if (isRunning && dtSec > 0) {
            state.chefDustAccum += dtSec;
            if (state.chefDustAccum >= 0.11) {
                state.chefDustAccum = 0;
                spawnDustPuff(chefPt.x - chefPt.dir * 2.5, chefPt.y, 'chef');
            }
        }

        if (dom.companion) {
            const compP = Math.min(100, state.visualChefP + 4.4);
            const compPt = samplePath(compP);
            const compStrideY = isRunning ? -Math.abs(Math.sin(t * 16 + 1.2)) * 4.2 : 0;
            dom.companion.style.left = `${compPt.x.toFixed(2)}%`;
            dom.companion.style.top = `${compPt.y.toFixed(2)}%`;
            dom.companion.style.setProperty('--face-dir', String(compPt.dir));
            dom.companion.style.setProperty('--dyn-y', `${compStrideY.toFixed(1)}px`);
            dom.companion.classList.toggle('is-running', isRunning);
            dom.companion.classList.toggle('is-climbing', isRunning && compPt.isStairs);
            dom.companion.classList.toggle('is-panicking', isWarn);
        }

        // Mouvement organique 60 FPS du poursuivant (ondulation, élans, roulis, vol en 8)
        if (dom.pursuer) {
            let dynX = 0;
            let dynY = 0;
            let dynRot = 0;

            if (state.cfg.pursuerType === 'snake') {
                dynY = Math.sin(t * 8.5) * 2.6;
                dynX = Math.cos(t * 4.25) * 2.2 * pursuerPt.dir;
                dynRot = Math.sin(t * 8.5) * 4.2;
            } else if (state.cfg.pursuerType === 'crocodile') {
                dynY = -Math.abs(Math.sin(t * 7.2)) * 3.0;
                dynX = Math.sin(t * 7.2) * 1.8 * pursuerPt.dir;
                dynRot = Math.cos(t * 7.2) * 3.8;
            } else if (state.cfg.pursuerType === 'boulder') {
                dynY = -Math.abs(Math.sin(t * 14)) * 2.8;
                dom.pursuer.style.setProperty('--roll-deg', `${state.boulderAngle.toFixed(1)}deg`);
                if (dtSec > 0 && !state.saved && !state.escaping && !state.caught) {
                    state.pursuerDustAccum += dtSec;
                    if (state.pursuerDustAccum >= 0.14) {
                        state.pursuerDustAccum = 0;
                        spawnDustPuff(pursuerPt.x - pursuerPt.dir * 3.2, pursuerPt.y, 'boulder');
                    }
                }
            } else if (state.cfg.pursuerType === 'wasp') {
                dynY = Math.sin(t * 11) * 5.2;
                dynX = Math.cos(t * 5.5) * 3.4;
                dynRot = Math.sin(t * 11) * 6.5;
            } else if (state.cfg.pursuerType === 'crab') {
                dynY = -Math.abs(Math.sin(t * 10)) * 2.6;
                dynRot = Math.sin(t * 10) * 6.0;
            }

            dom.pursuer.style.left = `${pursuerPt.x.toFixed(2)}%`;
            dom.pursuer.style.top = `${pursuerPt.y.toFixed(2)}%`;
            dom.pursuer.style.setProperty('--face-dir', String(pursuerPt.dir));
            dom.pursuer.style.setProperty('--dyn-x', `${dynX.toFixed(1)}px`);
            dom.pursuer.style.setProperty('--dyn-y', `${dynY.toFixed(1)}px`);
            dom.pursuer.style.setProperty('--dyn-rot', `${dynRot.toFixed(1)}deg`);
            dom.pursuer.classList.toggle('is-climbing', pursuerPt.isStairs);
            dom.pursuer.classList.toggle('is-striking', state.caught);
            dom.pursuer.classList.toggle('is-lunging', !state.caught && gapP <= DANGER_PANIC_GAP_P);
        }

        // Vague d'eau ou coulée de lave ondulée qui monte fidèlement avec le poursuivant
        if (dom.hazard) {
            const waveSwell = Math.sin(t * 3.8) * 1.4;
            const wPct = Math.min(99, Math.max(18, 18 + state.pursuerP * 1.15 + waveSwell));
            const hPct = Math.min(78, Math.max(14, 15 + Math.max(0, state.pursuerP - 10) * 0.72 + waveSwell * 0.6));
            dom.hazard.style.width = `${wPct.toFixed(2)}%`;
            dom.hazard.style.height = `${hPct.toFixed(2)}%`;
        }
    }

    function stepSimulation(dtSec) {
        if (!state || state.saved || state.caught || !api) return;
        const clampedDt = Math.max(0, Math.min(0.05, dtSec));
        state.elapsedSec += clampedDt;

        // 1. Avance fluide du Chef 3D (escaliers en S inclus, ZÉRO téléportation !)
        const diffChef = state.targetChefP - state.visualChefP;
        if (Math.abs(diffChef) > 0.05) {
            const runSpeed = state.escaping ? CHEF_RUN_SPEED * 1.45 : CHEF_RUN_SPEED;
            const step = Math.min(Math.abs(diffChef), runSpeed * clampedDt);
            state.visualChefP += Math.sign(diffChef) * step;
        } else {
            state.visualChefP = state.targetChefP;
        }

        if (state.escaping) {
            syncVisualFrame(clampedDt);
            if (state.visualChefP >= 98.2) {
                triggerChefSavedRewards();
            }
            return;
        }

        // 2. Avance organique 60 FPS du poursuivant (avec petit élan prédateur à l'approche)
        const pursuerPt = samplePath(state.pursuerP);
        const gapBefore = state.visualChefP - state.pursuerP;
        const surgeFactor = (state.cfg.pursuerType === 'snake' || state.cfg.pursuerType === 'crocodile') && gapBefore < 16
            ? 1 + 0.22 * Math.sin(state.elapsedSec * 5.2)
            : 1;
        state.pursuerP = Math.min(96, state.pursuerP + state.cfg.speedPerSec * surgeFactor * clampedDt);

        if (state.cfg.pursuerType === 'boulder') {
            state.boulderAngle = (state.boulderAngle + clampedDt * 290 * pursuerPt.dir) % 360;
        }

        state.chefP = state.visualChefP;
        syncVisualFrame(clampedDt);

        // 3. MODE HARDCORE INFAILLIBLE : dès que le poursuivant touche le Chef -> Arrêt immédiat !
        if (state.pursuerP >= state.visualChefP - CATCH_GAP_P) {
            state.caught = true;
            stopAnimationLoop();
            syncVisualFrame(0);

            try {
                if (stageEl) {
                    stageEl.classList.remove('diorama-hit');
                    void stageEl.offsetWidth;
                    stageEl.classList.add('diorama-hit');
                }
                const rect = stageEl ? stageEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: 160, width: 0, height: 0 };
                if (api.showFloatingText) {
                    api.showFloatingText(rect.left + rect.width / 2, rect.top + 60, '😱 CHEF ATTRAPÉ !', '#EF4444');
                }
                if (window.DabaliVFX && typeof window.DabaliVFX.burst === 'function') {
                    window.DabaliVFX.burst(rect.left + rect.width / 2, rect.top + 80, '#EF4444', 28);
                }
            } catch (_) {}

            // Appel INCONDITIONNEL pour stopper chrono, grille et afficher la modale Défaite !
            if (typeof api.triggerRescueFailure === 'function') {
                api.triggerRescueFailure(state.cfg.caughtMessage);
            }
        }
    }

    function startAnimationLoop() {
        stopAnimationLoop();
        if (!state || state.saved || state.caught) return;

        const scheduleNext = (cb) => {
            if (typeof requestAnimationFrame === 'function') {
                rafId = requestAnimationFrame(cb);
            } else {
                rafId = setTimeout(() => cb(Date.now()), 16);
            }
        };

        const tick = (ts) => {
            if (!state || state.saved || state.caught || !api) {
                stopAnimationLoop();
                return;
            }
            if (!lastFrameTs) lastFrameTs = ts;

            // PAUSE 100% ÉTANCHE
            if (api.isGameActive && !api.isGameActive()) {
                lastFrameTs = ts;
                scheduleNext(tick);
                return;
            }

            const dtSec = (ts - lastFrameTs) / 1000;
            lastFrameTs = ts;
            stepSimulation(dtSec);

            if (state && !state.saved && !state.caught) {
                scheduleNext(tick);
            }
        };

        scheduleNext(tick);
    }

    function triggerChefSavedRewards() {
        if (!state || !api || state.saved) return;
        state.saved = true;
        state.escaping = false;
        state.visualChefP = 99;
        state.targetChefP = 99;
        state.chefP = 99;
        stopAnimationLoop();
        renderWallsAndCounter();
        syncVisualFrame(0);

        if (dom && dom.viewport && !dom.viewport.querySelector('.labyrinth-saved-overlay')) {
            const ov = document.createElement('div');
            ov.className = 'labyrinth-saved-overlay';
            ov.innerHTML = '<span>👑 CHEF SAUVÉ ! COFFRE BONUS ACTIVÉ ⚡</span>';
            dom.viewport.appendChild(ov);
        }

        const cfg = state.cfg;
        try {
            api.addBonusScore(cfg.rewardPts || 500);
            if (cfg.bonusMoves && api.addBonusMoves) api.addBonusMoves(cfg.bonusMoves);
            if (cfg.bonusTime && api.addBonusTime) api.addBonusTime(cfg.bonusTime);
            if (cfg.bonusSpecials && api.spawnBonusSpecialTiles) api.spawnBonusSpecialTiles(cfg.bonusSpecials);

            const rect = stageEl ? stageEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: 150, width: 0, height: 0 };
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            api.showFloatingText(cx, cy, `👑 CHEF SAUVÉ ! +${cfg.bonusTime}s • +${cfg.bonusMoves} COUPS • +${cfg.bonusSpecials} ⚡`, '#00FF7F');
            if (window.DabaliVFX) {
                if (typeof window.DabaliVFX.burst === 'function') window.DabaliVFX.burst(cx, cy, '#FFD700', 38);
                if (typeof window.DabaliVFX.victoryConfetti === 'function') window.DabaliVFX.victoryConfetti();
            }
            if (window.DabaliAudioPro && typeof window.DabaliAudioPro.playDjembeRoll === 'function') {
                window.DabaliAudioPro.playDjembeRoll('victory');
            }
        } catch (_) {}
    }

    function launchEnergyComets(destroyedCells, targetWallIdx, cometCount = 3, onImpact) {
        const viewport = dom?.viewport || stageEl?.querySelector('#rescue-cave-viewport');
        const wallEl = stageEl?.querySelector(`.labyrinth-brick-wall[data-wall-idx="${targetWallIdx}"]`);
        const targetAnchor = wallEl || viewport;
        if (!targetAnchor) {
            if (onImpact) onImpact();
            return;
        }

        const tgtRect = targetAnchor.getBoundingClientRect();
        const endX = tgtRect.left + tgtRect.width / 2;
        const endY = tgtRect.top + tgtRect.height / 2;

        const boardRect = document.getElementById('grid')?.getBoundingClientRect()
            || { left: window.innerWidth * 0.25, top: window.innerHeight * 0.55, width: 220, height: 220 };
        const colors = [
            { core: '#FFF7ED', glow: '#EF4444', trail: '#FF5722' },
            { core: '#F0F9FF', glow: '#38BDF8', trail: '#0284C7' },
            { core: '#FEFCE8', glow: '#FFD700', trail: '#F59E0B' }
        ];

        const count = Math.max(1, Math.min(6, cometCount));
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

            const midX = (startX + endX) / 2 + (i % 2 === 0 ? 42 : -42);
            const midY = (startY + endY) / 2 - 22;
            const delay = i * 55;

            if (typeof comet.animate === 'function') {
                const anim = comet.animate([
                    { transform: 'translate3d(0, 0, 0) scale(0.7)', opacity: 0.9 },
                    { transform: `translate3d(${midX - startX}px, ${midY - startY}px, 0) scale(1.35)`, opacity: 1, offset: 0.5 },
                    { transform: `translate3d(${endX - startX}px, ${endY - startY}px, 0) scale(0.95)`, opacity: 1 }
                ], {
                    duration: 360,
                    delay,
                    easing: 'cubic-bezier(0.22, 0.8, 0.36, 1)'
                });
                anim.onfinish = () => {
                    comet.remove();
                    if (i === 0) spawnBrickDebris(endX, endY);
                };
            } else {
                setTimeout(() => comet.remove(), 360 + delay);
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
        }, 350);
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
        try {
            if (window.DabaliVFX && typeof window.DabaliVFX.burst === 'function') {
                window.DabaliVFX.burst(cx, cy, '#FFD700', 14);
            }
        } catch (_) {}
    }

    function computeBrickDamage(destroyedCells, comboCount, usedSuperCombo) {
        const rawTiles = Array.isArray(destroyedCells) && destroyedCells.length > 0
            ? destroyedCells.length
            : 3;
        const base = Math.max(3, rawTiles);
        if (usedSuperCombo) return Math.round(base * 1.45);
        if (comboCount >= 2 || rawTiles >= 5) return Math.round(base * 1.2);
        return base;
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
                level: lvl,
                cfg,
                walls: [...cfg.wallHp],
                visualChefP: 18,
                targetChefP: 18,
                chefP: 18,
                pursuerP: 0.5,
                elapsedSec: 0,
                boulderAngle: 0,
                chefDustAccum: 0,
                pursuerDustAccum: 0,
                escaping: false,
                saved: false,
                caught: false
            };
            ensureStageDom();
            renderWallsAndCounter();
            syncVisualFrame(0);
            if (typeof window.updateTileSize === 'function') {
                setTimeout(() => window.updateTileSize(), 30);
            }
            startAnimationLoop();
            return true;
        },

        onPlayerMoveResolved({ destroyedCells = [], comboCount = 1, usedSuperCombo = false } = {}) {
            if (!state || state.saved || state.escaping || state.caught || !api) return;

            const activeIdx = getActiveWallIndex();
            if (activeIdx === -1) return;

            const damage = computeBrickDamage(destroyedCells, comboCount, usedSuperCombo);
            const cometCount = usedSuperCombo
                ? 6
                : (comboCount >= 2 || destroyedCells.length >= 5 ? 4 : Math.min(4, Math.max(2, Math.floor(damage / 2))));

            const applyBrickDamage = () => {
                if (!state || state.saved || state.escaping || state.caught) return;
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
                    const pushBack = usedSuperCombo ? 5.5 : 3.0;
                    state.pursuerP = Math.max(0.5, state.pursuerP - pushBack);
                }

                renderWallsAndCounter();

                if (getTotalBricksLeft() <= 0) {
                    state.escaping = true;
                    state.targetChefP = 99;
                    syncVisualFrame(0);
                    return;
                }

                state.targetChefP = computeTargetChefP();
                syncVisualFrame(0);
            };

            launchEnergyComets(destroyedCells, activeIdx, cometCount, applyBrickDamage);
        },

        _getStateForTest() {
            return state ? {
                level: state.level,
                walls: [...state.walls],
                obstacleCount: state.walls.length,
                remainingObstacles: getRemainingObstaclesCount(),
                bricksLeft: getTotalBricksLeft(),
                visualChefP: state.visualChefP,
                targetChefP: state.targetChefP,
                pursuerP: state.pursuerP,
                boulderAngle: state.boulderAngle,
                escaping: state.escaping,
                saved: state.saved,
                caught: state.caught
            } : null;
        },

        _stepForTest(dtSec) {
            stepSimulation(dtSec);
        },

        reposition() {},

        cleanup
    };
})();
