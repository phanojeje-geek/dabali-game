// ============================================================================
// DABALI GAME v6.5 — MOTEUR 3D VIVANT 60 FPS « SAUVEZ LE CHEF ! »
// - Boucle requestAnimationFrame 60 FPS 100% fluide (ZÉRO téléportation !)
// - Chef 3D (+ Apprentie 3D Niv. 17+) qui court pas à pas, monte les escaliers
//   en S, projette son ombre au sol, soulève de la poussière, pousse les murs
//   et panique (💦 / 😱 VITE !) avec vignette rouge quand le danger approche.
// - Difficulté calibrée sur le nombre RÉEL de tuiles cassées (45 à 72 briques)
// - 8 niveaux de sauvetage variés : Python 3D, Rocher Géant 3D qui roule,
//   Crocodile 3D, Crabe Géant 3D, Guêpe Géante 3D, Lave + Serpent de Feu,
//   Tornade Électrique 3D et Tsunami + Python Royal !
// - Mode Hardcore strict : dès que le poursuivant touche le Chef -> Défaite !
// - Pause 100% étanche : fige immédiatement l'horloge delta-time du moteur.
// ============================================================================
(function () {
    'use strict';

    // Trajectoire calibrée au pixel près sur assets/rescue_cave_bg.jpg (3 étages en S)
    const LABYRINTH_PATH = [
        { p: 0,   x: 16, y: 89, dir: 1 },  // Cascade bas-gauche (départ poursuivant)
        { p: 18,  x: 38, y: 89, dir: 1 },  // Dalle Étage 1
        { p: 36,  x: 76, y: 89, dir: 1 },  // Bas de l'escalier droit
        { p: 45,  x: 84, y: 60, dir: -1 }, // Sommet escalier droit -> Étage 2
        { p: 66,  x: 24, y: 60, dir: -1 }, // Extrémité gauche Étage 2 -> bas escalier gauche
        { p: 75,  x: 17, y: 31, dir: 1 },  // Sommet escalier gauche -> Étage 3
        { p: 92,  x: 80, y: 31, dir: 1 },  // Devant la porte SORTIE en haut à droite
        { p: 100, x: 91, y: 24, dir: 1 }   // Sortie dans la lumière !
    ];

    // 3 murs de briques colorées répartis sur les 3 étages
    const WALL_SLOTS = [
        { id: 0, floor: 1, x: 67, y: 89, startChefP: 22, stopChefP: 31 },
        { id: 1, floor: 2, x: 46, y: 60, startChefP: 49, stopChefP: 56 },
        { id: 2, floor: 3, x: 50, y: 31, startChefP: 77, stopChefP: 84 }
    ];

    // 8 niveaux de sauvetage calibrés sur le nombre réel de tuiles cassées (45 -> 72)
    const RESCUE_LEVELS = {
        5: {
            mode: 'flood_snake',
            pursuerType: 'snake',
            hazard: 'water',
            title: 'SAUVEZ LE CHEF : CRUE & PYTHON 3D !',
            caughtMessage: 'La crue et le Python 3D ont rattrapé le Chef dans la caverne ! Enchaîne vite les combos pour briser les 45 briques !',
            wallHp: [12, 15, 18], // 45 briques
            speedPerSec: 1.05,
            hasCompanion: false,
            rewardPts: 500,
            bonusTime: 20,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        8: {
            mode: 'boulder',
            pursuerType: 'boulder',
            hazard: 'none',
            title: 'SAUVEZ LE CHEF : ROCHER GÉANT 3D !',
            caughtMessage: 'Le Rocher Géant 3D a écrasé le Chef dans la galerie ! Casse les tuiles plus vite pour libérer les escaliers !',
            wallHp: [14, 16, 18], // 48 briques
            speedPerSec: 1.12,
            hasCompanion: false,
            rewardPts: 550,
            bonusTime: 20,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        12: {
            mode: 'flood_croc',
            pursuerType: 'crocodile',
            hazard: 'water',
            title: 'SAUVEZ LE CHEF : CROCODILE 3D !',
            caughtMessage: 'Le Crocodile 3D de la lagune a rattrapé le Chef ! Enchaîne les combos pour le repousser !',
            wallHp: [15, 18, 19], // 52 briques
            speedPerSec: 1.18,
            hasCompanion: false,
            rewardPts: 600,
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
            wallHp: [16, 20, 20], // 56 briques
            speedPerSec: 1.22,
            hasCompanion: true,
            rewardPts: 650,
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
            wallHp: [18, 20, 22], // 60 briques
            speedPerSec: 1.28,
            hasCompanion: true,
            rewardPts: 700,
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
            wallHp: [19, 22, 23], // 64 briques
            speedPerSec: 1.32,
            hasCompanion: true,
            rewardPts: 750,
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
            wallHp: [20, 22, 24], // 66 briques
            speedPerSec: 1.36,
            hasCompanion: true,
            rewardPts: 800,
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
            wallHp: [22, 24, 26], // 72 briques
            speedPerSec: 1.44,
            hasCompanion: true,
            rewardPts: 900,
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

    const CATCH_GAP_P = 3.2;
    const DANGER_WARN_GAP_P = 15;
    const DANGER_PANIC_GAP_P = 9;
    const CHEF_RUN_SPEED = 27; // unités de parcours / sec (course fluide + escaliers !)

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

    function computeTargetChefP() {
        if (!state) return 22;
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
        const colors = ['b-red', 'b-gold', 'b-blue', 'b-purple'];
        const ratio = hp / Math.max(1, maxHp);
        const rows = Math.max(1, Math.min(4, Math.ceil(ratio * 4)));
        let bricks = '';
        for (let r = 0; r < rows; r++) {
            const c1 = colors[(wallIdx + r) % colors.length];
            const c2 = colors[(wallIdx + r + 2) % colors.length];
            bricks += `<div class="labyrinth-brick-row"><span class="labyrinth-brick ${c1}"></span><span class="labyrinth-brick ${c2}"></span></div>`;
        }
        const crackedClass = ratio <= 0.45 ? ' is-cracked' : '';
        return `
            <div class="labyrinth-brick-wall${crackedClass}" data-wall-idx="${wallIdx}" style="left:${slot.x}%; top:${slot.y}%;">
                <div class="labyrinth-wall-badge">${hp}</div>
                ${bricks}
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

            const hazardHtml = state.cfg.hazard === 'water'
                ? '<div class="rescue-cave-water" id="rescue-cave-hazard"></div>'
                : (state.cfg.hazard === 'lava'
                    ? '<div class="rescue-cave-lava" id="rescue-cave-hazard"></div>'
                    : '');

            stageEl.innerHTML = `
                <div class="rescue-diorama-header">
                    <span class="rescue-title-pill" id="rescue-hdr-title">${state.cfg.title}</span>
                    <span class="rescue-counter" id="rescue-hdr-count">🧱 ${getTotalBricksLeft()} briques</span>
                </div>
                <div class="rescue-cave-viewport" id="rescue-cave-viewport">
                    <div class="rescue-cave-bg"></div>
                    ${hazardHtml}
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
        if (dom.hdrCount) {
            dom.hdrCount.textContent = (state.saved || state.escaping)
                ? 'SORTIE 🏆'
                : `🧱 ${bricksLeft} brique${bricksLeft > 1 ? 's' : ''}`;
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

        const chefPt = samplePath(state.visualChefP);
        const pursuerPt = samplePath(state.pursuerP);
        const gapP = state.visualChefP - state.pursuerP;
        const activeWallIdx = getActiveWallIndex();
        const isRunning = !state.caught && Math.abs(state.targetChefP - state.visualChefP) > 0.35;
        const isPushing = !state.saved && !state.escaping && !state.caught && !isRunning && activeWallIdx >= 0;
        const isWarn = !state.saved && !state.escaping && !state.caught && gapP <= DANGER_WARN_GAP_P;
        const isPanic = !state.saved && !state.escaping && !state.caught && gapP <= DANGER_PANIC_GAP_P;

        stageEl.classList.toggle('rescue-saved', state.saved);
        stageEl.classList.toggle('rescue-danger-high', isWarn);
        stageEl.classList.toggle('rescue-danger-critical', isPanic);

        // Titre dynamique selon l'urgence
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

        // Vignette rouge pulsante selon la proximité réelle du poursuivant
        if (dom.vignette) {
            const intensity = isWarn
                ? Math.max(0.2, Math.min(1, (DANGER_WARN_GAP_P - gapP) / (DANGER_WARN_GAP_P - CATCH_GAP_P)))
                : 0;
            dom.vignette.style.opacity = intensity.toFixed(2);
        }

        // Position 60 FPS du Chef 3D + états vivants (course / escalier / poussée / panique)
        if (dom.chef) {
            dom.chef.style.left = `${chefPt.x.toFixed(2)}%`;
            dom.chef.style.top = `${chefPt.y.toFixed(2)}%`;
            dom.chef.style.setProperty('--face-dir', String(chefPt.dir));
            dom.chef.classList.toggle('is-running', isRunning);
            dom.chef.classList.toggle('is-climbing', isRunning && chefPt.isStairs);
            dom.chef.classList.toggle('is-pushing', isPushing);
            dom.chef.classList.toggle('is-panicking', isWarn);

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

        // Poussière sous les pas du Chef quand il court !
        if (isRunning && dtSec > 0) {
            state.chefDustAccum += dtSec;
            if (state.chefDustAccum >= 0.12) {
                state.chefDustAccum = 0;
                spawnDustPuff(chefPt.x - chefPt.dir * 2.5, chefPt.y, 'chef');
            }
        }

        // Compagnon 3D (Niv. 17+) qui suit fidèlement juste devant le Chef
        if (dom.companion) {
            const compP = Math.min(100, state.visualChefP + 4.8);
            const compPt = samplePath(compP);
            dom.companion.style.left = `${compPt.x.toFixed(2)}%`;
            dom.companion.style.top = `${compPt.y.toFixed(2)}%`;
            dom.companion.style.setProperty('--face-dir', String(compPt.dir));
            dom.companion.classList.toggle('is-running', isRunning);
            dom.companion.classList.toggle('is-climbing', isRunning && compPt.isStairs);
            dom.companion.classList.toggle('is-panicking', isWarn);
        }

        // Poursuivant 3D 60 FPS (Serpent, Rocher qui roule à 360°, Crocodile, Crabe, Guêpe, Tornade)
        if (dom.pursuer) {
            dom.pursuer.style.left = `${pursuerPt.x.toFixed(2)}%`;
            dom.pursuer.style.top = `${pursuerPt.y.toFixed(2)}%`;
            dom.pursuer.style.setProperty('--face-dir', String(pursuerPt.dir));
            dom.pursuer.classList.toggle('is-climbing', pursuerPt.isStairs);

            if (state.cfg.pursuerType === 'boulder') {
                dom.pursuer.style.setProperty('--roll-deg', `${state.boulderAngle.toFixed(1)}deg`);
                if (dtSec > 0 && !state.saved && !state.escaping && !state.caught) {
                    state.pursuerDustAccum += dtSec;
                    if (state.pursuerDustAccum >= 0.16) {
                        state.pursuerDustAccum = 0;
                        spawnDustPuff(pursuerPt.x - pursuerPt.dir * 3, pursuerPt.y, 'boulder');
                    }
                }
            }
        }

        // Vague d'eau ou coulée de lave qui monte visuellement avec pursuerP
        if (dom.hazard) {
            const wPct = Math.min(98, 22 + state.pursuerP * 1.12);
            const hPct = Math.min(76, 15 + Math.max(0, state.pursuerP - 8) * 0.74);
            dom.hazard.style.width = `${wPct.toFixed(2)}%`;
            dom.hazard.style.height = `${hPct.toFixed(2)}%`;
        }
    }

    function stepSimulation(dtSec) {
        if (!state || state.saved || state.caught || !api) return;
        const clampedDt = Math.max(0, Math.min(0.05, dtSec));

        // 1. Avance fluide du Chef 3D le long de LABYRINTH_PATH (escaliers inclus, ZÉRO téléportation !)
        const diffChef = state.targetChefP - state.visualChefP;
        if (Math.abs(diffChef) > 0.05) {
            const runSpeed = state.escaping ? CHEF_RUN_SPEED * 1.45 : CHEF_RUN_SPEED;
            const step = Math.min(Math.abs(diffChef), runSpeed * clampedDt);
            state.visualChefP += Math.sign(diffChef) * step;
        } else {
            state.visualChefP = state.targetChefP;
        }

        // Si le dernier mur vient de tomber et que le Chef atteint la porte lumineuse -> Victoire Sauvetage !
        if (state.escaping) {
            syncVisualFrame(clampedDt);
            if (state.visualChefP >= 98.2) {
                triggerChefSavedRewards();
            }
            return;
        }

        // 2. Avance continue 60 FPS du poursuivant + rotation 360° du rocher
        const pursuerPt = samplePath(state.pursuerP);
        state.pursuerP = Math.min(96, state.pursuerP + state.cfg.speedPerSec * clampedDt);
        if (state.cfg.pursuerType === 'boulder') {
            state.boulderAngle = (state.boulderAngle + clampedDt * 280 * pursuerPt.dir) % 360;
        }

        // Synchroniser la rétro-compatibilité chefP pour tests/inspecteurs
        state.chefP = state.visualChefP;
        syncVisualFrame(clampedDt);

        // 3. MODE HARDCORE STRICT : contact poursuivant <-> Chef = Défaite immédiate !
        if (state.pursuerP >= state.visualChefP - CATCH_GAP_P) {
            state.caught = true;
            stopAnimationLoop();
            syncVisualFrame(0);

            const rect = stageEl ? stageEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: 160, width: 0, height: 0 };
            api.showFloatingText(rect.left + rect.width / 2, rect.top + 60, '😱 CHEF ATTRAPÉ !', '#EF4444');
            if (window.DabaliVFX) window.DabaliVFX.burst(rect.left + rect.width / 2, rect.top + 80, '#EF4444', 28);
            if (api.triggerRescueFailure) {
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

            // PAUSE 100% ÉTANCHE : on fige le delta-time tant que le jeu est en pause / caché / modal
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

    // COMÈTES D'ÉNERGIE LUMINEUSES (des tuiles cassées en bas -> vers les briques en haut !)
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
                    duration: 380,
                    delay,
                    easing: 'cubic-bezier(0.22, 0.8, 0.36, 1)'
                });
                anim.onfinish = () => {
                    comet.remove();
                    if (i === 0) spawnBrickDebris(endX, endY);
                };
            } else {
                setTimeout(() => comet.remove(), 380 + delay);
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
        }, 370);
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

    function computeBrickDamage(destroyedCells, comboCount, usedSuperCombo) {
        const rawTiles = Array.isArray(destroyedCells) && destroyedCells.length > 0
            ? destroyedCells.length
            : 3;
        const base = Math.max(3, rawTiles);
        if (usedSuperCombo) return Math.round(base * 1.7);
        if (comboCount >= 2 || rawTiles >= 5) return Math.round(base * 1.35);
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
                visualChefP: 22,
                targetChefP: 22,
                chefP: 22,
                pursuerP: 1,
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

            // Dégâts calibrés sur le nombre RÉEL de tuiles cassées + multiplicateur Combo !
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

                // Les combos repoussent brièvement le poursuivant pour offrir un sursis tactique !
                if (usedSuperCombo || comboCount >= 2) {
                    const pushBack = usedSuperCombo ? 8 : 4.5;
                    state.pursuerP = Math.max(1, state.pursuerP - pushBack);
                }

                renderWallsAndCounter();

                if (getTotalBricksLeft() <= 0) {
                    // Voie libre ! Le Chef sprinte à 60 FPS jusqu'à la porte lumineuse avant la victoire !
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

        // Helpers internes exposés pour vérification automatisée
        _getStateForTest() {
            return state ? {
                level: state.level,
                walls: [...state.walls],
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

        reposition() {
            // Responsive 100% pourcentages dans #rescue-cave-viewport
        },

        cleanup
    };
})();
