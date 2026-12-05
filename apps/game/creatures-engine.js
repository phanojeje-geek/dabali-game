// ============================================================================
// DABALI GAME v4.0 — MOTEUR « LES VISITEURS DU GARBADROME » (MIX MATCH-3 × ZUMA)
// 100% autonome, 100% hors-ligne (SVG 3D cartoon + 60 FPS), zéro régression Match-3
// ============================================================================
(function () {
    'use strict';

    const CREATURE_SPECS = {
        turtle: {
            id: 'turtle',
            name: 'Tonton Tortue « Zuma »',
            emoji: '🐢',
            badge: 'DÉFI ZUMA',
            accent: '#10B981',
            interval: 4,
            stunTurns: 3,
            rewardPoints: 150,
            shortRule: 'Pivote façon Zuma et crache un Sachet Garba tous les 4 coups !',
            tipRule: 'Fais un Combo ×2+ ou casse un obstacle pour l’étourdir (+150 pts) !'
        },
        mouse: {
            id: 'mouse',
            name: 'Souris Chapardeuse',
            emoji: '🐭',
            badge: 'VISITEUR MALIN',
            accent: '#F59E0B',
            interval: 4,
            stunTurns: 3,
            rewardPoints: 200,
            shortRule: 'Se balade sur la grille à chaque coup et pose une Caisse après 4 tours !',
            tipRule: 'Fais un alignement juste à côté d’elle pour la chasser (+200 pts) !'
        },
        rabbit: {
            id: 'rabbit',
            name: 'Lapin Bondisseur « Zébié »',
            emoji: '🐰',
            badge: 'FARCEUR TURBO',
            accent: '#EC4899',
            interval: 3,
            stunTurns: 3,
            rewardPoints: 180,
            bonusMoves: 2,
            shortRule: 'Bondit tous les 3 coups et mélange 2 tuiles autour de lui !',
            tipRule: 'Touche-le avec un alignement adjacent pour gagner +2 COUPS gratuits 🥕 !'
        },
        crab: {
            id: 'crab',
            name: 'Crabe de la Lagune',
            emoji: '🦀',
            badge: 'BOSS QUARTIER',
            accent: '#EF4444',
            interval: 3,
            hp: 2,
            stunTurns: 4,
            rewardPoints: 300,
            shortRule: 'Patrouille sur une ligne et gèle les cases derrière lui tous les 3 coups !',
            tipRule: '2 matchs adjacents (ou 1 Super-Combo) le renvoient à la lagune (+300 pts) !'
        }
    };

    const SVGS = {
        turtle: `<svg viewBox="0 0 80 80" width="56" height="56" aria-hidden="true">
            <defs>
                <radialGradient id="tShell" cx="45%" cy="35%" r="65%">
                    <stop offset="0%" stop-color="#34D399"/>
                    <stop offset="60%" stop-color="#059669"/>
                    <stop offset="100%" stop-color="#064E3B"/>
                </radialGradient>
                <linearGradient id="tGold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#FFE066"/>
                    <stop offset="100%" stop-color="#D97706"/>
                </linearGradient>
            </defs>
            <!-- Pattes -->
            <ellipse cx="18" cy="24" rx="8" ry="6" fill="#6EE7B7" stroke="#064E3B" stroke-width="2.2"/>
            <ellipse cx="62" cy="24" rx="8" ry="6" fill="#6EE7B7" stroke="#064E3B" stroke-width="2.2"/>
            <ellipse cx="20" cy="58" rx="8" ry="6" fill="#6EE7B7" stroke="#064E3B" stroke-width="2.2"/>
            <ellipse cx="60" cy="58" rx="8" ry="6" fill="#6EE7B7" stroke="#064E3B" stroke-width="2.2"/>
            <!-- Carapace Zuma dorée -->
            <circle cx="40" cy="40" r="24" fill="url(#tShell)" stroke="url(#tGold)" stroke-width="4"/>
            <polygon points="40,22 52,32 48,48 32,48 28,32" fill="rgba(255,215,0,0.28)" stroke="#FDE047" stroke-width="2"/>
            <!-- Tête canon Zuma (pointe vers le bas par défaut) -->
            <circle cx="40" cy="65" r="11" fill="#34D399" stroke="#064E3B" stroke-width="2.5"/>
            <circle cx="35.5" cy="67" r="3" fill="#FFF"/><circle cx="35.5" cy="68" r="1.5" fill="#111"/>
            <circle cx="44.5" cy="67" r="3" fill="#FFF"/><circle cx="44.5" cy="68" r="1.5" fill="#111"/>
            <!-- Orbe magique prête dans la bouche -->
            <circle class="zuma-orb-mouth" cx="40" cy="75" r="5" fill="#FF7A00" stroke="#FFD700" stroke-width="1.8"/>
        </svg>`,

        mouse: `<svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
            <defs>
                <radialGradient id="mBody" cx="40%" cy="35%" r="65%">
                    <stop offset="0%" stop-color="#E2E8F0"/>
                    <stop offset="100%" stop-color="#64748B"/>
                </radialGradient>
            </defs>
            <circle cx="17" cy="18" r="11" fill="#94A3B8" stroke="#1E293B" stroke-width="2.4"/>
            <circle cx="17" cy="18" r="6" fill="#FDA4AF"/>
            <circle cx="47" cy="18" r="11" fill="#94A3B8" stroke="#1E293B" stroke-width="2.4"/>
            <circle cx="47" cy="18" r="6" fill="#FDA4AF"/>
            <ellipse cx="32" cy="36" rx="19" ry="17" fill="url(#mBody)" stroke="#1E293B" stroke-width="2.6"/>
            <circle cx="25" cy="32" r="3.6" fill="#111"/><circle cx="26" cy="31" r="1.3" fill="#FFF"/>
            <circle cx="39" cy="32" r="3.6" fill="#111"/><circle cx="40" cy="31" r="1.3" fill="#FFF"/>
            <ellipse cx="32" cy="40" rx="4.5" ry="3.2" fill="#FB7185"/>
            <path d="M16 40 L24 41 M16 44 L24 43 M48 40 L40 41 M48 44 L40 43" stroke="#1E293B" stroke-width="1.8" stroke-linecap="round"/>
        </svg>`,

        rabbit: `<svg viewBox="0 0 64 64" width="46" height="46" aria-hidden="true">
            <defs>
                <radialGradient id="rBody" cx="45%" cy="35%" r="65%">
                    <stop offset="0%" stop-color="#FFFFFF"/>
                    <stop offset="100%" stop-color="#FBCFE8"/>
                </radialGradient>
            </defs>
            <ellipse cx="23" cy="15" rx="6" ry="13" transform="rotate(-12 23 15)" fill="#FFF" stroke="#9D174D" stroke-width="2.3"/>
            <ellipse cx="23" cy="16" rx="3" ry="8" transform="rotate(-12 23 16)" fill="#F9A8D4"/>
            <ellipse cx="41" cy="15" rx="6" ry="13" transform="rotate(12 41 15)" fill="#FFF" stroke="#9D174D" stroke-width="2.3"/>
            <ellipse cx="41" cy="16" rx="3" ry="8" transform="rotate(12 41 16)" fill="#F9A8D4"/>
            <circle cx="32" cy="39" r="18" fill="url(#rBody)" stroke="#9D174D" stroke-width="2.5"/>
            <circle cx="25.5" cy="36" r="3.4" fill="#1E1B4B"/><circle cx="26.5" cy="35" r="1.2" fill="#FFF"/>
            <circle cx="38.5" cy="36" r="3.4" fill="#1E1B4B"/><circle cx="39.5" cy="35" r="1.2" fill="#FFF"/>
            <polygon points="32,42 29,39 35,39" fill="#EC4899"/>
            <path d="M27 45 Q32 49 37 45" stroke="#9D174D" stroke-width="2" fill="none" stroke-linecap="round"/>
        </svg>`,

        crab: `<svg viewBox="0 0 64 64" width="46" height="46" aria-hidden="true">
            <defs>
                <radialGradient id="cBody" cx="45%" cy="35%" r="65%">
                    <stop offset="0%" stop-color="#FF6B6B"/>
                    <stop offset="100%" stop-color="#B91C1C"/>
                </radialGradient>
            </defs>
            <!-- Pinces -->
            <path d="M12 28 C4 18, 12 8, 20 14 C16 17, 17 21, 22 22" fill="#EF4444" stroke="#7F1D1D" stroke-width="2.4"/>
            <path d="M52 28 C60 18, 52 8, 44 14 C48 17, 47 21, 42 22" fill="#EF4444" stroke="#7F1D1D" stroke-width="2.4"/>
            <!-- Corps -->
            <ellipse cx="32" cy="39" rx="20" ry="14" fill="url(#cBody)" stroke="#7F1D1D" stroke-width="2.6"/>
            <!-- Yeux sur tiges -->
            <line x1="25" y1="27" x2="23" y2="19" stroke="#7F1D1D" stroke-width="3"/>
            <line x1="39" y1="27" x2="41" y2="19" stroke="#7F1D1D" stroke-width="3"/>
            <circle cx="23" cy="18" r="4.5" fill="#FFF" stroke="#7F1D1D" stroke-width="2"/><circle cx="23" cy="18" r="2" fill="#111"/>
            <circle cx="41" cy="18" r="4.5" fill="#FFF" stroke="#7F1D1D" stroke-width="2"/><circle cx="41" cy="18" r="2" fill="#111"/>
            <path d="M25 43 Q32 48 39 43" stroke="#FFF" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        </svg>`
    };

    let activeState = null;
    let gameApi = null;
    let pedestalEl = null;
    let boardTokenEl = null;
    let introTimer = null;

    function getCreatureTypeForLevel(lvl) {
        if (!Number.isFinite(lvl) || lvl < 3) return null;
        if (lvl >= 3 && lvl <= 5) return 'turtle';
        if (lvl >= 6 && lvl <= 8) return 'mouse';
        if (lvl >= 9 && lvl <= 11) return 'rabbit';
        if (lvl >= 12 && lvl <= 14) return 'crab';
        const cycle = ['turtle', 'mouse', 'rabbit', 'crab'];
        return cycle[(lvl - 15) % cycle.length];
    }

    function cleanup() {
        if (introTimer) {
            clearTimeout(introTimer);
            introTimer = null;
        }
        if (pedestalEl && pedestalEl.parentNode) pedestalEl.remove();
        if (boardTokenEl && boardTokenEl.parentNode) boardTokenEl.remove();
        document.querySelectorAll('.creature-projectile, .creature-intro-toast').forEach(el => el.remove());
        pedestalEl = null;
        boardTokenEl = null;
        activeState = null;
    }

    function getGridBounds() {
        const gridEl = document.getElementById('grid');
        if (!gridEl) return null;
        return { gridEl, rect: gridEl.getBoundingClientRect() };
    }

    function pickRandomNormalCell(exclude = null) {
        if (!gameApi) return null;
        const grid = gameApi.getGrid();
        const size = gameApi.getGridSize();
        const candidates = [];
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                const tile = grid[r] && grid[r][c];
                if (!tile || !tile.type || gameApi.isObstacleId(tile.type.id)) continue;
                if (exclude && exclude.r === r && exclude.c === c) continue;
                candidates.push({ r, c, tile });
            }
        }
        if (!candidates.length) return null;
        return candidates[Math.floor(Math.random() * candidates.length)];
    }

    function renderPedestalBar() {
        if (!activeState) return;
        const board = document.getElementById('game-board');
        if (!board || !board.parentNode) return;

        if (!pedestalEl) {
            pedestalEl = document.createElement('div');
            pedestalEl.id = 'creature-stage-banner';
            pedestalEl.className = 'creature-stage-banner';
            board.parentNode.insertBefore(pedestalEl, board);
        }

        const spec = activeState.spec;
        const isStunned = activeState.stunned > 0;
        const statusText = isStunned
            ? `💫 Étourdi (${activeState.stunned} tour${activeState.stunned > 1 ? 's' : ''})`
            : spec.id === 'turtle'
                ? `🎯 Tir Zuma dans ${activeState.countdown} coup${activeState.countdown > 1 ? 's' : ''}`
                : spec.id === 'crab'
                    ? `❤️ ${activeState.hp}/${spec.hp} • Glace dans ${activeState.countdown}`
                    : `⚡ Action dans ${activeState.countdown} coup${activeState.countdown > 1 ? 's' : ''}`;

        pedestalEl.classList.toggle('is-stunned', isStunned);
        pedestalEl.classList.toggle('is-warning', !isStunned && activeState.countdown <= 1);
        pedestalEl.style.setProperty('--creature-accent', spec.accent);

        pedestalEl.innerHTML = `
            <div class="creature-avatar-mini" id="creature-mini-svg">${SVGS[spec.id]}</div>
            <div class="creature-banner-info">
                <div class="creature-banner-name">${spec.emoji} ${spec.name}</div>
                <div class="creature-banner-status">${statusText}</div>
            </div>
            <button type="button" class="creature-tip-btn" aria-label="Astuce personnage" title="Comment le battre ?">?</button>
        `;

        pedestalEl.querySelector('.creature-tip-btn')?.addEventListener('click', () => {
            showIntroCard(spec, true);
        });
    }

    function positionBoardToken() {
        if (!activeState || !boardTokenEl || activeState.pos == null || !gameApi) return;
        const grid = gameApi.getGrid();
        const tile = grid[activeState.pos.r] && grid[activeState.pos.r][activeState.pos.c];
        if (!tile || !tile.el) return;
        boardTokenEl.style.left = tile.el.style.left || `${activeState.pos.c * 44}px`;
        boardTokenEl.style.top = tile.el.style.top || `${activeState.pos.r * 44}px`;
        boardTokenEl.style.width = tile.el.style.width || '42px';
        boardTokenEl.style.height = tile.el.style.height || '42px';
    }

    function renderBoardToken() {
        if (!activeState || activeState.spec.id === 'turtle') return;
        const gridEl = document.getElementById('grid');
        if (!gridEl) return;

        if (!boardTokenEl) {
            boardTokenEl = document.createElement('div');
            boardTokenEl.className = `creature-board-token creature-${activeState.spec.id}`;
            boardTokenEl.innerHTML = SVGS[activeState.spec.id];
            gridEl.appendChild(boardTokenEl);
        }

        if (activeState.stunned > 0) {
            boardTokenEl.classList.add('hidden');
        } else {
            boardTokenEl.classList.remove('hidden');
            positionBoardToken();
        }
    }

    function showIntroCard(spec, force = false) {
        const seenKey = `dabali_creature_intro_${spec.id}`;
        if (!force) {
            try {
                if (sessionStorage.getItem(seenKey)) return;
                sessionStorage.setItem(seenKey, '1');
            } catch (_) {}
        }

        document.querySelectorAll('.creature-intro-toast').forEach(el => el.remove());
        const card = document.createElement('div');
        card.className = 'creature-intro-toast';
        card.style.setProperty('--creature-accent', spec.accent);
        card.innerHTML = `
            <div class="creature-intro-svg">${SVGS[spec.id]}</div>
            <div class="creature-intro-body">
                <span class="creature-intro-badge">${spec.badge}</span>
                <h4>${spec.name}</h4>
                <p>${spec.shortRule}</p>
                <p class="creature-intro-tip">💡 ${spec.tipRule}</p>
            </div>
            <button type="button" class="creature-intro-close" aria-label="Fermer">&times;</button>
        `;
        const dismiss = () => {
            if (card.parentNode) card.remove();
        };
        card.querySelector('.creature-intro-close')?.addEventListener('click', dismiss);
        card.addEventListener('click', dismiss);
        document.body.appendChild(card);

        if (introTimer) clearTimeout(introTimer);
        introTimer = setTimeout(dismiss, force ? 6500 : 4800);
    }

    function fireZumaProjectile(targetCell) {
        if (!targetCell || !targetCell.tile || !targetCell.tile.el) return;
        const mini = document.getElementById('creature-mini-svg');
        const targetRect = targetCell.tile.el.getBoundingClientRect();
        const startRect = mini ? mini.getBoundingClientRect() : { left: window.innerWidth / 2, top: 120, width: 40, height: 40 };

        const startX = startRect.left + startRect.width / 2;
        const startY = startRect.top + startRect.height / 2;
        const endX = targetRect.left + targetRect.width / 2;
        const endY = targetRect.top + targetRect.height / 2;

        // Orienter la tortue vers la case cible façon Zuma !
        if (mini) {
            const angleDeg = (Math.atan2(endY - startY, endX - startX) * 180) / Math.PI - 90;
            mini.style.transform = `rotate(${Math.round(angleDeg)}deg) scale(1.12)`;
            setTimeout(() => {
                if (mini) mini.style.transform = 'rotate(0deg) scale(1)';
            }, 650);
        }

        const orb = document.createElement('div');
        orb.className = 'creature-projectile';
        orb.textContent = '🛍️';
        orb.style.left = `${startX - 16}px`;
        orb.style.top = `${startY - 16}px`;
        document.body.appendChild(orb);

        requestAnimationFrame(() => {
            orb.style.transform = `translate3d(${endX - startX}px, ${endY - startY}px, 0) scale(1.25) rotate(360deg)`;
        });

        setTimeout(() => {
            if (orb.parentNode) orb.remove();
            if (!gameApi) return;
            gameApi.placeObstacleAt(targetCell.r, targetCell.c, 'SACHET');
            gameApi.showFloatingText(endX, endY - 16, '🐢 TIR ZUMA !', '#FF9F1C');
            if (window.DabaliVFX) window.DabaliVFX.burst(endX, endY, '#FF7A00', 18);
            if (window.DabaliAudioPro) window.DabaliAudioPro.playDjembe('slap', 0, 0.7);
        }, 460);
    }

    function executeCreatureAction() {
        if (!activeState || !gameApi) return;
        const spec = activeState.spec;

        if (spec.id === 'turtle') {
            const target = pickRandomNormalCell();
            if (target) fireZumaProjectile(target);
            activeState.countdown = spec.interval;
            renderPedestalBar();
            return;
        }

        if (spec.id === 'mouse') {
            if (activeState.pos) {
                gameApi.placeObstacleAt(activeState.pos.r, activeState.pos.c, 'CRATE');
                const tile = gameApi.getGrid()[activeState.pos.r]?.[activeState.pos.c];
                if (tile?.el) {
                    const rct = tile.el.getBoundingClientRect();
                    gameApi.showFloatingText(rct.left + rct.width / 2, rct.top - 10, '🐭 CAISSE POSÉE !', '#F59E0B');
                }
            }
            const nextSpot = pickRandomNormalCell(activeState.pos);
            if (nextSpot) activeState.pos = { r: nextSpot.r, c: nextSpot.c };
            activeState.countdown = spec.interval;
            renderBoardToken();
            renderPedestalBar();
            return;
        }

        if (spec.id === 'rabbit') {
            const cellA = pickRandomNormalCell();
            const cellB = pickRandomNormalCell(cellA);
            if (cellA && cellB) {
                gameApi.swapTwoNormalTiles(cellA.r, cellA.c, cellB.r, cellB.c);
                activeState.pos = { r: cellB.r, c: cellB.c };
                const tile = gameApi.getGrid()[cellB.r]?.[cellB.c];
                if (tile?.el) {
                    const rct = tile.el.getBoundingClientRect();
                    gameApi.showFloatingText(rct.left + rct.width / 2, rct.top - 12, '🐰 HOP ! MÉLANGE !', '#EC4899');
                    if (window.DabaliVFX) window.DabaliVFX.burst(rct.left + rct.width / 2, rct.top + rct.height / 2, '#EC4899', 14);
                }
            }
            activeState.countdown = spec.interval;
            renderBoardToken();
            renderPedestalBar();
            return;
        }

        if (spec.id === 'crab') {
            if (activeState.pos) {
                const { r, c } = activeState.pos;
                gameApi.placeObstacleAt(r, c, 'FROZEN');
                const size = gameApi.getGridSize();
                let nextC = c + activeState.dir;
                if (nextC < 0 || nextC >= size) {
                    activeState.dir *= -1;
                    nextC = Math.max(0, Math.min(size - 1, c + activeState.dir));
                }
                activeState.pos = { r, c: nextC };
                const tile = gameApi.getGrid()[r]?.[nextC];
                if (tile?.el) {
                    const rct = tile.el.getBoundingClientRect();
                    gameApi.showFloatingText(rct.left + rct.width / 2, rct.top - 12, '🦀 GLACE LAGUNE !', '#38BDF8');
                }
            }
            activeState.countdown = spec.interval;
            renderBoardToken();
            renderPedestalBar();
        }
    }

    function stepBoardCreatureBetweenActions() {
        if (!activeState || !gameApi || activeState.stunned > 0) return;
        const spec = activeState.spec;
        if (spec.id === 'mouse' && activeState.pos) {
            const size = gameApi.getGridSize();
            const grid = gameApi.getGrid();
            const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]].sort(() => Math.random() - 0.5);
            for (const [dr, dc] of dirs) {
                const nr = activeState.pos.r + dr;
                const nc = activeState.pos.c + dc;
                if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
                    const t = grid[nr]?.[nc];
                    if (t && t.type && !gameApi.isObstacleId(t.type.id)) {
                        activeState.pos = { r: nr, c: nc };
                        renderBoardToken();
                        break;
                    }
                }
            }
        }
    }

    function isAdjacentOrSame(pos, destroyedCells) {
        if (!pos || !Array.isArray(destroyedCells)) return false;
        return destroyedCells.some(cell => Math.abs(cell.r - pos.r) <= 1 && Math.abs(cell.c - pos.c) <= 1);
    }

    function stunActiveCreature() {
        if (!activeState || !gameApi) return;
        const spec = activeState.spec;
        activeState.stunned = spec.stunTurns;
        activeState.countdown = spec.interval;
        if (spec.hp) activeState.hp = spec.hp;

        gameApi.addBonusScore(spec.rewardPoints);
        let msg = `${spec.emoji} ÉTOURDI ! +${spec.rewardPoints} PTS !`;
        if (spec.bonusMoves) {
            gameApi.addBonusMoves(spec.bonusMoves);
            msg = `🥕 CAROTTE DORÉE ! +${spec.bonusMoves} COUPS !`;
        }

        const anchor = (boardTokenEl && !boardTokenEl.classList.contains('hidden')) ? boardTokenEl : pedestalEl;
        const rect = anchor ? anchor.getBoundingClientRect() : { left: window.innerWidth / 2, top: 180, width: 0, height: 0 };
        gameApi.showFloatingText(rect.left + rect.width / 2, rect.top, msg, '#00FF7F');
        if (window.DabaliVFX) window.DabaliVFX.burst(rect.left + rect.width / 2, rect.top + 20, '#FFD700', 22);
        if (window.DabaliAudioPro) window.DabaliAudioPro.playBalafon(4);

        renderBoardToken();
        renderPedestalBar();
    }

    window.DabaliCreatures = {
        getSpecs() {
            return CREATURE_SPECS;
        },

        initForLevel(levelId, helpers) {
            cleanup();
            gameApi = helpers;
            const creatureId = getCreatureTypeForLevel(levelId);
            if (!creatureId) return;

            const spec = CREATURE_SPECS[creatureId];
            let startPos = null;
            if (creatureId !== 'turtle') {
                const picked = pickRandomNormalCell();
                startPos = picked ? { r: picked.r, c: picked.c } : { r: 3, c: 3 };
            }

            activeState = {
                spec,
                countdown: spec.interval,
                stunned: 0,
                hp: spec.hp || 1,
                pos: startPos,
                dir: 1
            };

            renderPedestalBar();
            renderBoardToken();
            setTimeout(() => {
                if (activeState && activeState.spec.id === spec.id) {
                    showIntroCard(spec, false);
                }
            }, 600);
        },

        onPlayerMoveResolved({ destroyedCells = [], comboCount = 0, usedSuperCombo = false } = {}) {
            if (!activeState || !gameApi) return;
            const spec = activeState.spec;

            // 1. Si étourdi, décrémenter le temps de repos
            if (activeState.stunned > 0) {
                activeState.stunned -= 1;
                if (activeState.stunned === 0 && spec.id !== 'turtle') {
                    const spot = pickRandomNormalCell();
                    if (spot) activeState.pos = { r: spot.r, c: spot.c };
                }
                renderBoardToken();
                renderPedestalBar();
                return;
            }

            // 2. Vérifier si le joueur a contré/touché le personnage ce tour-ci
            let hitCreature = false;
            if (spec.id === 'turtle') {
                hitCreature = comboCount >= 2 || usedSuperCombo;
            } else {
                hitCreature = usedSuperCombo || isAdjacentOrSame(activeState.pos, destroyedCells);
            }

            if (hitCreature) {
                const dmg = usedSuperCombo ? 2 : 1;
                activeState.hp -= dmg;
                if (activeState.hp <= 0) {
                    stunActiveCreature();
                    return;
                } else {
                    const rect = boardTokenEl ? boardTokenEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: 200, width: 0 };
                    gameApi.showFloatingText(rect.left + rect.width / 2, rect.top - 10, '🦀 TOUCHÉ ! Encore 1 coup !', '#FFD700');
                    renderPedestalBar();
                    return;
                }
            }

            // 3. Sinon, avancer le compte à rebours du personnage
            activeState.countdown -= 1;
            if (activeState.countdown <= 0) {
                executeCreatureAction();
            } else {
                stepBoardCreatureBetweenActions();
                renderPedestalBar();
            }
        },

        reposition() {
            positionBoardToken();
        },

        cleanup
    };
})();
