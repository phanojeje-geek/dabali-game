// ============================================================================
// DABALI GAME v5.0 — MOTEUR « LES VISITEURS DU GARBADROME » (30 NIVEAUX)
// - Vraie Tortue/Grenouille Totem Zuma 3D AU MILIEU DU PLATEAU (socle 2x2, PV, rotation 360°, tir de boules 3D)
// - Oiseau Calao, Souris, Lapin (+2 coups 🥕), Crabe, Singe (+1 Booster), Feu du Maquis,
//   Tapis Roulant (Pont HKB), Cases Mystères (?) et Tornade Tropicale !
// ============================================================================
(function () {
    'use strict';

    const CENTER_BOSS_CELLS = [
        { r: 3, c: 3 }, { r: 3, c: 4 },
        { r: 4, c: 3 }, { r: 4, c: 4 }
    ];

    const CREATURE_SPECS = {
        zuma_boss: {
            id: 'zuma_boss',
            name: 'Tortue Zuma 3D (IA Sabotage)',
            emoji: '🐢',
            badge: 'BOSS 3D AUTONOME',
            accent: '#10B981',
            interval: 3,
            autoFireSec: 7.0,
            hp: 6,
            rewardPoints: 500,
            rewardMoves: 2,
            shortRule: 'Autonome au centre ! Elle repère tes tuiles de même couleur et tire des boules 3D pour changer leur couleur et casser tes combos !',
            tipRule: 'Fais des matchs autour de son arène centrale ou des Super-Combos pour détruire ses PV (+500 pts & +2 Coups) !'
        },
        bird: {
            id: 'bird',
            name: 'Oiseau Pique-Assiette',
            emoji: '🐦',
            badge: 'VOL SUR ABIDJAN',
            accent: '#38BDF8',
            interval: 4,
            stunTurns: 3,
            rewardPoints: 160,
            shortRule: 'Survole la grille et pique sur une case cible tous les 4 coups pour la bloquer !',
            tipRule: 'Fais un match sur sa cible lumineuse (ou Combo ×2+) pour le chasser (+160 pts) !'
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
            badge: 'GARDIEN LAGUNE',
            accent: '#EF4444',
            interval: 3,
            hp: 2,
            stunTurns: 4,
            rewardPoints: 300,
            shortRule: 'Patrouille sur une ligne et gèle les cases derrière lui tous les 3 coups !',
            tipRule: '2 matchs adjacents (ou 1 Super-Combo) le renvoient à la lagune (+300 pts) !'
        },
        monkey: {
            id: 'monkey',
            name: 'Singe Farceur du Banco',
            emoji: '🐒',
            badge: 'FARCEUR DU BANCO',
            accent: '#D97706',
            interval: 4,
            stunTurns: 3,
            rewardPoints: 250,
            bonusBooster: 'bomb',
            shortRule: 'Lance 2 Sachets surprises sur le plateau tous les 4 coups !',
            tipRule: 'Déclenche un Super-Combo ou Combo ×2+ pour recevoir +1 💣 Bombe gratuite !'
        },
        fire_boss: {
            id: 'fire_boss',
            name: 'Braise du Maquis',
            emoji: '🔥',
            badge: 'CHALEUR MAQUIS',
            accent: '#F97316',
            interval: 3,
            stunTurns: 3,
            rewardPoints: 260,
            shortRule: 'Allume une case en feu tous les 3 coups si on ne l’étouffe pas !',
            tipRule: 'Fais un Combo ×2+ ou un Super-Combo pour éteindre la braise (+260 pts) !'
        },
        conveyor: {
            id: 'conveyor',
            name: 'Tapis Roulant (Pont HKB)',
            emoji: '🚇',
            badge: 'PLATEAU MOBILE',
            accent: '#06B6D4',
            interval: 1,
            stunTurns: 0,
            rewardPoints: 0,
            shortRule: 'La rangée centrale glisse d’1 case vers la droite à chaque coup !',
            tipRule: 'Profite du mouvement de la rangée pour créer des cascades géantes !'
        },
        mystery: {
            id: 'mystery',
            name: 'Caisse Mystère d’Adjamé',
            emoji: '🎁',
            badge: 'SURPRISE BONUS',
            accent: '#A855F7',
            interval: 3,
            stunTurns: 2,
            rewardPoints: 250,
            bonusMoves: 1,
            shortRule: 'Une boîte cadeau dorée apparaît sur le plateau tous les 3 coups !',
            tipRule: 'Fais un alignement adjacent au cadeau 🎁 pour gagner +250 pts et +1 Coup bonus !'
        },
        tornado: {
            id: 'tornado',
            name: 'Tornade Tropicale',
            emoji: '🌪️',
            badge: 'SAISON DES PLUIES',
            accent: '#6366F1',
            interval: 4,
            stunTurns: 2,
            rewardPoints: 280,
            shortRule: 'Tous les 4 coups, un tourbillon fait pivoter 4 tuiles (2×2) sur la grille !',
            tipRule: 'Enchaîne un Super-Combo pour dissiper la tornade (+280 pts) !'
        }
    };

    // TOUS LES ANIMAUX EN VRAI RENDU 3D STUDIO TRANSPARENT (Pixar / Supercell / Zuma)
    const ZUMA_3D_CENTER_HTML = `<img src="assets/sprites/zuma_turtle_3d.png" alt="Tortue Zuma 3D" class="zuma-3d-img zuma-rotator" draggable="false">`;
    const sprite3d = (file, alt) => `<img src="assets/sprites/${file}" alt="${alt}" class="creature-3d-sprite" draggable="false">`;

    const SVGS = {
        zuma_boss: sprite3d('zuma_turtle_3d.png', 'Tortue Zuma 3D'),
        bird: sprite3d('bird_3d.png', 'Oiseau Calao 3D'),
        mouse: sprite3d('mouse_3d.png', 'Souris 3D'),
        rabbit: sprite3d('rabbit_3d.png', 'Lapin 3D'),
        crab: sprite3d('crab_3d.png', 'Crabe 3D'),
        monkey: sprite3d('monkey_3d.png', 'Singe 3D'),
        fire_boss: `<svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
            <path d="M32,6 C46,20 52,32 48,46 C44,56 20,56 16,46 C12,32 20,20 32,6 Z" fill="#F97316" stroke="#9A3412" stroke-width="2.5"/>
            <path d="M32,20 C40,30 42,40 36,48 C30,52 24,48 24,40 C24,32 28,26 32,20 Z" fill="#FDE047"/>
            <circle cx="26" cy="38" r="3" fill="#111"/><circle cx="38" cy="38" r="3" fill="#111"/>
        </svg>`,
        conveyor: `<svg viewBox="0 0 64 64" width="42" height="42" aria-hidden="true">
            <rect x="6" y="20" width="52" height="24" rx="12" fill="#0891B2" stroke="#CFFAFE" stroke-width="2.5"/>
            <path d="M18,32 L30,24 L30,40 Z M34,32 L46,24 L46,40 Z" fill="#FFD700" transform="rotate(180 32 32)"/>
        </svg>`,
        mystery: `<svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
            <rect x="10" y="16" width="44" height="40" rx="10" fill="#9333EA" stroke="#FDE047" stroke-width="3"/>
            <rect x="28" y="16" width="8" height="40" fill="#FDE047"/>
            <rect x="10" y="31" width="44" height="8" fill="#FDE047"/>
            <text x="32" y="42" text-anchor="middle" font-size="22" font-weight="900" fill="#581C87">?</text>
        </svg>`,
        tornado: `<svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
            <ellipse cx="32" cy="14" rx="22" ry="6" fill="#818CF8" stroke="#E0E7FF" stroke-width="2"/>
            <ellipse cx="32" cy="26" rx="16" ry="5" fill="#6366F1" stroke="#E0E7FF" stroke-width="2"/>
            <ellipse cx="32" cy="38" rx="11" ry="4" fill="#4F46E5" stroke="#E0E7FF" stroke-width="2"/>
            <ellipse cx="32" cy="49" rx="6" ry="3" fill="#3730A3" stroke="#E0E7FF" stroke-width="2"/>
        </svg>`
    };

    let activeState = null;
    let gameApi = null;
    let pedestalEl = null;
    let centerBossEl = null;
    let boardTokenEl = null;
    let introTimer = null;
    let autonomousTimer = null;
    let isFiringNow = false;
    let firingStartedAt = 0;
    let firingSafetyTimer = null;
    let pausedAt = 0;

    function isCenterBossLevel(lvl) {
        return lvl === 4 || lvl === 22 || lvl === 30;
    }

    function getChallengeForLevel(lvl) {
        if (!Number.isFinite(lvl) || lvl < 3) return null;
        // Niveaux dédiés aux Scénarios de Sauvetage 3D ou Batailles de Bastions 3D (zéro conflit !)
        if (window.DabaliRescue && window.DabaliRescue.isRescueLevel(lvl)) return null;
        if (window.DabaliBattle && window.DabaliBattle.isBattleLevel(lvl)) return null;
        if ([3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20, 21, 23, 24, 25, 26, 27, 28, 29].includes(lvl)) return null;
        if (lvl === 3) return { id: 'bird' };
        if (lvl === 4) return { id: 'zuma_boss', hp: 6, interval: 3, autoFireSec: 7.0 };
        if (lvl === 6 || lvl === 7) return { id: 'mouse' };
        if (lvl === 9 || lvl === 10) return { id: 'rabbit' };
        if (lvl === 11 || lvl === 12) return { id: 'crab' };
        if (lvl === 13 || lvl === 14) return { id: 'monkey' };
        if (lvl === 15) return { id: 'fire_boss' };
        if (lvl === 16 || lvl === 18) return { id: 'conveyor' };
        if (lvl >= 19 && lvl <= 21) return { id: 'mystery' };
        if (lvl === 22) return { id: 'zuma_boss', hp: 8, interval: 2, autoFireSec: 5.5 };
        if (lvl === 23 || lvl === 24) return { id: 'bird' };
        if (lvl === 27) return { id: 'monkey' };
        if (lvl === 28) return { id: 'tornado' };
        if (lvl === 30) return { id: 'zuma_boss', hp: 10, interval: 2, autoFireSec: 4.8 };
        const cycle = ['mouse', 'rabbit', 'crab', 'monkey', 'mystery', 'tornado'];
        return { id: cycle[(lvl - 31) % cycle.length] };
    }

    function resetFiringLock() {
        isFiringNow = false;
        firingStartedAt = 0;
        if (firingSafetyTimer) {
            clearTimeout(firingSafetyTimer);
            firingSafetyTimer = null;
        }
    }

    function stopAutonomousLoop() {
        if (autonomousTimer) {
            clearInterval(autonomousTimer);
            autonomousTimer = null;
        }
        resetFiringLock();
    }

    function cleanup() {
        stopAutonomousLoop();
        if (introTimer) {
            clearTimeout(introTimer);
            introTimer = null;
        }
        if (pedestalEl && pedestalEl.parentNode) pedestalEl.remove();
        if (centerBossEl && centerBossEl.parentNode) centerBossEl.remove();
        if (boardTokenEl && boardTokenEl.parentNode) boardTokenEl.remove();
        document.querySelectorAll('.creature-projectile, .creature-intro-toast, .zuma-target-reticle').forEach(el => el.remove());
        pedestalEl = null;
        centerBossEl = null;
        boardTokenEl = null;
        activeState = null;
    }

    // IA ANTI-JOUEUR : Repère les paires / trios de MÊME COULEUR prêts à casser !
    function findSameColorThreatTile() {
        if (!gameApi) return null;
        const grid = gameApi.getGrid();
        const size = gameApi.getGridSize();
        const hotThreats = [];
        const pairs = [];

        const isNormal = (r, c) => {
            if (r < 0 || r >= size || c < 0 || c >= size) return null;
            const t = grid[r]?.[c];
            if (!t || !t.type || gameApi.isObstacleId(t.type.id)) return null;
            return t;
        };

        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                const t = isNormal(r, c);
                if (!t) continue;

                // Paire horizontale de même couleur
                const right = isNormal(r, c + 1);
                if (right && right.type.id === t.type.id) {
                    const entry = { r, c, tile: t };
                    // Vérifier si un 3e identique est proche (1 coup de casser !)
                    const nearby = [
                        isNormal(r, c - 2), isNormal(r - 1, c - 1), isNormal(r + 1, c - 1),
                        isNormal(r, c + 3), isNormal(r - 1, c + 2), isNormal(r + 1, c + 2)
                    ];
                    if (nearby.some(n => n && n.type.id === t.type.id)) {
                        hotThreats.push(Math.random() < 0.5 ? entry : { r, c: c + 1, tile: right });
                    } else {
                        pairs.push(entry);
                    }
                }

                // Paire verticale de même couleur
                const down = isNormal(r + 1, c);
                if (down && down.type.id === t.type.id) {
                    const entry = { r, c, tile: t };
                    const nearby = [
                        isNormal(r - 2, c), isNormal(r - 1, c - 1), isNormal(r - 1, c + 1),
                        isNormal(r + 3, c), isNormal(r + 2, c - 1), isNormal(r + 2, c + 1)
                    ];
                    if (nearby.some(n => n && n.type.id === t.type.id)) {
                        hotThreats.push(Math.random() < 0.5 ? entry : { r: r + 1, c, tile: down });
                    } else {
                        pairs.push(entry);
                    }
                }

                // Motif X _ X (1 tuile entre deux identiques)
                const skipRight = isNormal(r, c + 2);
                if (skipRight && skipRight.type.id === t.type.id) {
                    const midUp = isNormal(r - 1, c + 1);
                    const midDown = isNormal(r + 1, c + 1);
                    if ((midUp && midUp.type.id === t.type.id) || (midDown && midDown.type.id === t.type.id)) {
                        hotThreats.push(Math.random() < 0.5 ? { r, c, tile: t } : { r, c: c + 2, tile: skipRight });
                    }
                }
            }
        }

        if (hotThreats.length > 0) {
            return hotThreats[Math.floor(Math.random() * hotThreats.length)];
        }
        if (pairs.length > 0) {
            return pairs[Math.floor(Math.random() * pairs.length)];
        }
        return pickRandomNormalCell();
    }

    function startAutonomousZumaLoop() {
        stopAutonomousLoop();
        if (!activeState || activeState.spec.id !== 'zuma_boss' || activeState.defeated) return;
        const intervalMs = Math.round((activeState.autoFireSec || 7.0) * 1000);
        activeState.lastAutoShotAt = Date.now();

        autonomousTimer = setInterval(() => {
            if (!activeState || activeState.defeated || activeState.spec.id !== 'zuma_boss' || !gameApi) {
                stopAutonomousLoop();
                return;
            }
            // Garde-fou anti-blocage : si un tir est resté coincé > 1.5s, on libère le verrou
            if (isFiringNow && firingStartedAt > 0 && (Date.now() - firingStartedAt) > 1500) {
                resetFiringLock();
                centerBossEl?.classList.remove('is-aiming', 'is-firing');
                document.querySelectorAll('.zuma-target-reticle').forEach(el => el.remove());
            }
            if (isFiringNow) return;
            if (gameApi.isGameActive && !gameApi.isGameActive()) return;

            const elapsed = Date.now() - (activeState.lastAutoShotAt || 0);
            if (elapsed >= intervalMs) {
                activeState.lastAutoShotAt = Date.now();
                const target = findSameColorThreatTile();
                if (target) {
                    fireZumaSabotageShot(target);
                }
            } else if (centerBossEl) {
                // Elle tourne lentement en continu en scannant les paires de même couleur !
                activeState.angle = (activeState.angle + 22) % 360;
                const rot = centerBossEl.querySelector('.zuma-rotator');
                if (rot) rot.style.transform = `rotate(${activeState.angle}deg)`;
            }
        }, 850);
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

    function positionCenterBoss() {
        if (!centerBossEl || !gameApi) return;
        const m = gameApi.getTileMetrics ? gameApi.getTileMetrics() : { tileSize: 40, gap: 4 };
        const step = m.tileSize + m.gap;
        centerBossEl.style.left = `${3 * step}px`;
        centerBossEl.style.top = `${3 * step}px`;
        centerBossEl.style.width = `${2 * m.tileSize + m.gap}px`;
        centerBossEl.style.height = `${2 * m.tileSize + m.gap}px`;
    }

    function renderCenterZumaBoss() {
        if (!activeState || activeState.spec.id !== 'zuma_boss') return;
        const gridEl = document.getElementById('grid');
        if (!gridEl) return;

        if (!centerBossEl || !centerBossEl.isConnected) {
            centerBossEl = document.createElement('div');
            centerBossEl.id = 'zuma-center-boss';
            centerBossEl.className = 'zuma-center-boss';
            gridEl.appendChild(centerBossEl);
        }

        const defeated = activeState.defeated;
        const hpPct = Math.max(0, Math.round((activeState.hp / activeState.maxHp) * 100));

        centerBossEl.classList.toggle('is-defeated', defeated);
        if (defeated) {
            centerBossEl.classList.remove('is-aiming', 'is-firing', 'is-hit');
            centerBossEl.innerHTML = `
                <div class="zuma-victory-medallion">
                    <span>👑</span>
                    <small>VAINCU !</small>
                </div>
            `;
        } else {
            // Mise à jour DOM en place (sans détruire la tortue 3D pendant sa rotation / ses tirs !)
            let hpFill = centerBossEl.querySelector('.zuma-hp-fill');
            let hpText = centerBossEl.querySelector('.zuma-hp-text');
            let rot = centerBossEl.querySelector('.zuma-rotator');
            if (!hpFill || !hpText || !rot) {
                centerBossEl.innerHTML = `
                    <div class="zuma-hp-bar"><div class="zuma-hp-fill" style="width:${hpPct}%;"></div><span class="zuma-hp-text">${activeState.hp}/${activeState.maxHp} PV</span></div>
                    ${ZUMA_3D_CENTER_HTML}
                    <div class="zuma-shot-pill">🎯 IA ACTIVE</div>
                `;
                hpFill = centerBossEl.querySelector('.zuma-hp-fill');
                hpText = centerBossEl.querySelector('.zuma-hp-text');
                rot = centerBossEl.querySelector('.zuma-rotator');
            } else {
                hpFill.style.width = `${hpPct}%`;
                hpText.textContent = `${activeState.hp}/${activeState.maxHp} PV`;
            }
            if (rot) rot.style.transform = `rotate(${activeState.angle || 0}deg)`;
            if (!isFiringNow) {
                centerBossEl.classList.toggle('is-aiming', activeState.countdown <= 1);
            }
        }
        positionCenterBoss();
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
        let statusText = '';
        if (activeState.defeated) {
            statusText = '👑 Boss vaincu ! Voie libre !';
        } else if (activeState.stunned > 0) {
            statusText = `💫 Étourdi (${activeState.stunned} tour${activeState.stunned > 1 ? 's' : ''})`;
        } else if (spec.id === 'zuma_boss') {
            statusText = `❤️ ${activeState.hp}/${activeState.maxHp} PV • Sabote tes paires en direct !`;
        } else if (spec.id === 'conveyor') {
            statusText = '🚇 La rangée centrale glisse à chaque coup !';
        } else if (spec.id === 'crab') {
            statusText = `❤️ ${activeState.hp}/${activeState.maxHp} • Glace dans ${activeState.countdown}`;
        } else if (spec.id === 'mystery') {
            statusText = `🎁 Cadeau actif sur la grille ! (Prochain dans ${activeState.countdown})`;
        } else {
            statusText = `⚡ Action dans ${activeState.countdown} coup${activeState.countdown > 1 ? 's' : ''}`;
        }

        pedestalEl.classList.toggle('is-stunned', activeState.stunned > 0 || activeState.defeated);
        pedestalEl.classList.toggle('is-warning', !activeState.defeated && activeState.stunned === 0 && activeState.countdown <= 1 && spec.id !== 'conveyor');
        pedestalEl.style.setProperty('--creature-accent', spec.accent);

        pedestalEl.innerHTML = `
            <div class="creature-avatar-mini" id="creature-mini-svg">${SVGS[spec.id] || SVGS.mouse}</div>
            <div class="creature-banner-info">
                <div class="creature-banner-name">${spec.emoji} ${spec.name}</div>
                <div class="creature-banner-status">${statusText}</div>
            </div>
            <button type="button" class="creature-tip-btn" aria-label="Astuce défi" title="Comment le contrer ?">?</button>
        `;

        pedestalEl.querySelector('.creature-tip-btn')?.addEventListener('click', () => {
            showIntroCard(spec, true);
        });
    }

    function positionBoardToken() {
        if (!activeState || !boardTokenEl || !activeState.pos || !gameApi) return;
        const tile = gameApi.getGrid()[activeState.pos.r]?.[activeState.pos.c];
        if (!tile || !tile.el) return;
        boardTokenEl.style.left = tile.el.style.left || `${activeState.pos.c * 44}px`;
        boardTokenEl.style.top = tile.el.style.top || `${activeState.pos.r * 44}px`;
        boardTokenEl.style.width = tile.el.style.width || '42px';
        boardTokenEl.style.height = tile.el.style.height || '42px';
    }

    function renderBoardToken() {
        if (!activeState) return;
        const onBoardTypes = ['bird', 'mouse', 'rabbit', 'crab', 'mystery'];
        if (!onBoardTypes.includes(activeState.spec.id)) return;
        const gridEl = document.getElementById('grid');
        if (!gridEl) return;

        if (!boardTokenEl) {
            boardTokenEl = document.createElement('div');
            boardTokenEl.className = `creature-board-token creature-${activeState.spec.id}`;
            boardTokenEl.innerHTML = SVGS[activeState.spec.id];
            gridEl.appendChild(boardTokenEl);
        }

        if (activeState.stunned > 0 || !activeState.pos) {
            boardTokenEl.classList.add('hidden');
        } else {
            boardTokenEl.classList.remove('hidden');
            positionBoardToken();
        }
    }

    function showIntroCard(spec, force = false) {
        const seenKey = `dabali_v5_intro_${spec.id}`;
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
            <div class="creature-intro-svg">${SVGS[spec.id] || SVGS.mouse}</div>
            <div class="creature-intro-body">
                <span class="creature-intro-badge">${spec.badge}</span>
                <h4>${spec.name}</h4>
                <p>${spec.shortRule}</p>
                <p class="creature-intro-tip">💡 ${spec.tipRule}</p>
            </div>
            <button type="button" class="creature-intro-close" aria-label="Fermer">&times;</button>
        `;
        const dismiss = () => { if (card.parentNode) card.remove(); };
        card.querySelector('.creature-intro-close')?.addEventListener('click', dismiss);
        card.addEventListener('click', dismiss);
        document.body.appendChild(card);

        if (introTimer) clearTimeout(introTimer);
        introTimer = setTimeout(dismiss, force ? 6500 : 4800);
    }

    function fireZumaSabotageShot(targetCell) {
        if (!targetCell || !targetCell.tile?.el || !targetCell.tile.el.isConnected || !centerBossEl || isFiringNow) return;
        const bossRect = centerBossEl.getBoundingClientRect();
        const targetRect = targetCell.tile.el.getBoundingClientRect();
        if (bossRect.width <= 0 || targetRect.width <= 0) return;

        isFiringNow = true;
        firingStartedAt = Date.now();
        if (firingSafetyTimer) clearTimeout(firingSafetyTimer);
        firingSafetyTimer = setTimeout(() => {
            resetFiringLock();
            centerBossEl?.classList.remove('is-aiming', 'is-firing');
        }, 1400);

        const startX = bossRect.left + bossRect.width / 2;
        const startY = bossRect.top + bossRect.height / 2;
        const endX = targetRect.left + targetRect.width / 2;
        const endY = targetRect.top + targetRect.height / 2;

        // 1. Pivote la vraie Tortue 3D exactement face à la paire de même couleur !
        const angleDeg = (Math.atan2(endY - startY, endX - startX) * 180) / Math.PI - 90;
        activeState.angle = Math.round(angleDeg);
        const rot = centerBossEl.querySelector('.zuma-rotator');
        if (rot) rot.style.transform = `rotate(${activeState.angle}deg)`;
        centerBossEl.classList.add('is-aiming');

        // 2. Viseur laser sur la tuile de la paire menacée
        const reticle = document.createElement('div');
        reticle.className = 'zuma-target-reticle';
        reticle.style.left = `${targetRect.left - 3}px`;
        reticle.style.top = `${targetRect.top - 3}px`;
        reticle.style.width = `${targetRect.width + 6}px`;
        reticle.style.height = `${targetRect.height + 6}px`;
        document.body.appendChild(reticle);

        setTimeout(() => {
            if (!activeState || activeState.defeated || !centerBossEl) {
                if (reticle.parentNode) reticle.remove();
                resetFiringLock();
                return;
            }
            centerBossEl.classList.remove('is-aiming');
            centerBossEl.classList.add('is-firing');
            setTimeout(() => centerBossEl?.classList.remove('is-firing'), 420);

            // 3. Boule d'énergie 3D tirée depuis la bouche de la Tortue 3D
            const orb = document.createElement('div');
            orb.className = 'creature-projectile zuma-orb-3d';
            orb.style.left = `${startX - 15}px`;
            orb.style.top = `${startY - 15}px`;
            document.body.appendChild(orb);

            requestAnimationFrame(() => {
                orb.style.transform = `translate3d(${endX - startX}px, ${endY - startY}px, 0) scale(1.25) rotate(540deg)`;
            });

            setTimeout(() => {
                if (orb.parentNode) orb.remove();
                if (reticle.parentNode) reticle.remove();
                resetFiringLock();
                if (!gameApi || !activeState || activeState.defeated) return;
                if (gameApi.isGameActive && !gameApi.isGameActive()) return;

                // 4. SABOTAGE : change la couleur/ingrédient de la tuile pour casser la paire du joueur !
                const morphed = gameApi.sabotageTileColor
                    ? gameApi.sabotageTileColor(targetCell.r, targetCell.c)
                    : false;
                if (morphed) {
                    gameApi.showFloatingText(endX, endY - 16, '🐢 SABOTAGE !', '#FF7A00');
                    if (window.DabaliVFX) window.DabaliVFX.burst(endX, endY, '#C026D3', 18);
                    if (window.DabaliAudioPro) window.DabaliAudioPro.playDjembe('slap', 0, 0.75);
                    if (gameApi.resolvePostMutationMatches) gameApi.resolvePostMutationMatches();
                }
            }, 390);
        }, 300);
    }

    function executeAction() {
        if (!activeState || !gameApi || activeState.defeated) return;
        const spec = activeState.spec;

        if (spec.id === 'zuma_boss') {
            activeState.lastAutoShotAt = Date.now();
            const target = findSameColorThreatTile();
            if (target) fireZumaSabotageShot(target);
            activeState.countdown = activeState.interval;
            renderCenterZumaBoss();
            renderPedestalBar();
            return;
        }

        if (spec.id === 'bird') {
            if (activeState.pos) {
                gameApi.placeObstacleAt(activeState.pos.r, activeState.pos.c, 'SACHET');
                const tile = gameApi.getGrid()[activeState.pos.r]?.[activeState.pos.c];
                if (tile?.el) {
                    const rct = tile.el.getBoundingClientRect();
                    gameApi.showFloatingText(rct.left + rct.width / 2, rct.top - 10, '🐦 PIQUE-ASSIETTE !', '#38BDF8');
                }
            }
            const next = pickRandomNormalCell(activeState.pos);
            if (next) activeState.pos = { r: next.r, c: next.c };
            activeState.countdown = activeState.interval;
            renderBoardToken();
            renderPedestalBar();
            return;
        }

        if (spec.id === 'mouse') {
            if (activeState.pos) {
                gameApi.placeObstacleAt(activeState.pos.r, activeState.pos.c, 'CRATE');
            }
            const nextSpot = pickRandomNormalCell(activeState.pos);
            if (nextSpot) activeState.pos = { r: nextSpot.r, c: nextSpot.c };
            activeState.countdown = activeState.interval;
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
                }
                if (gameApi.resolvePostMutationMatches) gameApi.resolvePostMutationMatches();
            }
            activeState.countdown = activeState.interval;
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
            }
            activeState.countdown = activeState.interval;
            renderBoardToken();
            renderPedestalBar();
            return;
        }

        if (spec.id === 'monkey') {
            const c1 = pickRandomNormalCell();
            const c2 = pickRandomNormalCell(c1);
            if (c1) gameApi.placeObstacleAt(c1.r, c1.c, 'SACHET');
            if (c2) gameApi.placeObstacleAt(c2.r, c2.c, 'SACHET');
            gameApi.showFloatingText(window.innerWidth / 2, window.innerHeight / 2 - 40, '🐒 SINGE DU BANCO ! ×2', '#F59E0B');
            activeState.countdown = activeState.interval;
            renderPedestalBar();
            return;
        }

        if (spec.id === 'fire_boss') {
            const target = pickRandomNormalCell();
            if (target) {
                gameApi.placeObstacleAt(target.r, target.c, 'FIRE');
                const rct = target.tile.el.getBoundingClientRect();
                gameApi.showFloatingText(rct.left + rct.width / 2, rct.top - 12, '🔥 BRAISE DU MAQUIS !', '#FF4500');
            }
            activeState.countdown = activeState.interval;
            renderPedestalBar();
            return;
        }

        if (spec.id === 'conveyor') {
            if (gameApi.shiftRowRight) gameApi.shiftRowRight(3);
            if (gameApi.resolvePostMutationMatches) gameApi.resolvePostMutationMatches();
            renderPedestalBar();
            return;
        }

        if (spec.id === 'mystery') {
            const nextSpot = pickRandomNormalCell(activeState.pos);
            if (nextSpot) activeState.pos = { r: nextSpot.r, c: nextSpot.c };
            activeState.countdown = activeState.interval;
            renderBoardToken();
            renderPedestalBar();
            return;
        }

        if (spec.id === 'tornado') {
            const size = gameApi.getGridSize();
            const rr = 1 + Math.floor(Math.random() * (size - 3));
            const cc = 1 + Math.floor(Math.random() * (size - 3));
            gameApi.swapTwoNormalTiles(rr, cc, rr, cc + 1);
            gameApi.swapTwoNormalTiles(rr + 1, cc, rr + 1, cc + 1);
            gameApi.swapTwoNormalTiles(rr, cc, rr + 1, cc + 1);
            gameApi.showFloatingText(window.innerWidth / 2, window.innerHeight / 2 - 35, '🌪️ TORNADE TROPICALE !', '#818CF8');
            if (gameApi.resolvePostMutationMatches) gameApi.resolvePostMutationMatches();
            activeState.countdown = activeState.interval;
            renderPedestalBar();
        }
    }

    function isAdjacentToCenterBoss(destroyedCells) {
        if (!Array.isArray(destroyedCells)) return false;
        return destroyedCells.some(cell =>
            CENTER_BOSS_CELLS.some(bc => Math.abs(cell.r - bc.r) <= 1 && Math.abs(cell.c - bc.c) <= 1)
        );
    }

    function isAdjacentOrSame(pos, destroyedCells) {
        if (!pos || !Array.isArray(destroyedCells)) return false;
        return destroyedCells.some(cell => Math.abs(cell.r - pos.r) <= 1 && Math.abs(cell.c - pos.c) <= 1);
    }

    function rewardAndStun() {
        if (!activeState || !gameApi) return;
        const spec = activeState.spec;
        activeState.stunned = spec.stunTurns || 3;
        activeState.countdown = activeState.interval;
        if (spec.hp) activeState.hp = spec.hp;

        gameApi.addBonusScore(spec.rewardPoints || 150);
        let msg = `${spec.emoji} CONTRÉ ! +${spec.rewardPoints} PTS !`;
        if (spec.bonusMoves) {
            gameApi.addBonusMoves(spec.bonusMoves);
            msg = spec.id === 'rabbit'
                ? `🥕 CAROTTE DORÉE ! +${spec.bonusMoves} COUPS !`
                : `🎁 CADEAU OUVERT ! +${spec.rewardPoints} PTS & +${spec.bonusMoves} COUP !`;
        } else if (spec.bonusBooster && gameApi.addBonusBooster) {
            gameApi.addBonusBooster(spec.bonusBooster, 1);
            msg = `🐒 BONUS DU BANCO ! +1 💣 BOMBE !`;
        }

        const anchor = (boardTokenEl && !boardTokenEl.classList.contains('hidden')) ? boardTokenEl : pedestalEl;
        const rect = anchor ? anchor.getBoundingClientRect() : { left: window.innerWidth / 2, top: 180, width: 0, height: 0 };
        gameApi.showFloatingText(rect.left + rect.width / 2, rect.top, msg, '#00FF7F');
        if (window.DabaliVFX) window.DabaliVFX.burst(rect.left + rect.width / 2, rect.top + 20, '#FFD700', 22);
        if (window.DabaliAudioPro && typeof window.DabaliAudioPro.playBalafonNote === 'function') {
            window.DabaliAudioPro.playBalafonNote(440, 0, 0.85);
        }

        renderBoardToken();
        renderPedestalBar();
    }

    window.DabaliCreatures = {
        getSpecs() {
            return CREATURE_SPECS;
        },

        isCenterBossLevel,

        initForLevel(levelId, helpers) {
            cleanup();
            gameApi = helpers;
            const entry = getChallengeForLevel(levelId);
            if (!entry) return;

            const spec = CREATURE_SPECS[entry.id];
            const maxHp = entry.hp || spec.hp || 1;
            const interval = entry.interval || spec.interval || 4;

            let startPos = null;
            if (['bird', 'mouse', 'rabbit', 'crab', 'mystery'].includes(spec.id)) {
                const picked = pickRandomNormalCell();
                startPos = picked ? { r: picked.r, c: picked.c } : { r: 2, c: 2 };
            }

            activeState = {
                spec,
                interval,
                autoFireSec: entry.autoFireSec || spec.autoFireSec || 5.5,
                lastAutoShotAt: Date.now(),
                countdown: interval,
                stunned: 0,
                hp: maxHp,
                maxHp,
                defeated: false,
                angle: 0,
                pos: startPos,
                dir: 1
            };

            renderPedestalBar();
            if (spec.id === 'zuma_boss') {
                renderCenterZumaBoss();
                startAutonomousZumaLoop();
            } else {
                renderBoardToken();
            }

            setTimeout(() => {
                if (activeState && activeState.spec.id === spec.id) {
                    showIntroCard(spec, false);
                }
            }, 650);
        },

        onPlayerMoveResolved({ destroyedCells = [], comboCount = 0, usedSuperCombo = false } = {}) {
            if (!activeState || !gameApi || activeState.defeated) return;
            const spec = activeState.spec;

            // Mode spécial : Tapis roulant (glisse à chaque coup)
            if (spec.id === 'conveyor') {
                executeAction();
                return;
            }

            // Mode BOSS CENTRAL 2x2 (Tortue Totem Zuma 3D)
            if (spec.id === 'zuma_boss') {
                const hitAdjacent = isAdjacentToCenterBoss(destroyedCells);
                let damage = 0;
                if (usedSuperCombo) damage = 3;
                else if (comboCount >= 3) damage = 2;
                else if (hitAdjacent || comboCount >= 2) damage = 1;

                if (damage > 0) {
                    activeState.hp = Math.max(0, activeState.hp - damage);
                    if (centerBossEl) {
                        centerBossEl.classList.remove('is-hit');
                        void centerBossEl.offsetWidth;
                        centerBossEl.classList.add('is-hit');
                        setTimeout(() => centerBossEl?.classList.remove('is-hit'), 360);
                        const rct = centerBossEl.getBoundingClientRect();
                        if (activeState.hp <= 0) {
                            activeState.defeated = true;
                            stopAutonomousLoop();
                            gameApi.addBonusScore(spec.rewardPoints);
                            if (spec.rewardMoves && gameApi.addBonusMoves) {
                                gameApi.addBonusMoves(spec.rewardMoves);
                            }
                            gameApi.showFloatingText(rct.left + rct.width / 2, rct.top, `👑 TORTUE 3D VAINCUE ! +${spec.rewardPoints} PTS & +2 COUPS !`, '#00FF7F');
                            if (window.DabaliVFX) window.DabaliVFX.burst(rct.left + rct.width / 2, rct.top + rct.height / 2, '#FFD700', 34);
                            if (window.DabaliAudioPro) window.DabaliAudioPro.playDjembeRoll('victory');
                            renderCenterZumaBoss();
                            renderPedestalBar();
                            return;
                        } else {
                            gameApi.showFloatingText(rct.left + rct.width / 2, rct.top - 6, `💥 -${damage} PV ZUMA !`, '#FFD700');
                        }
                    }
                    // La tortue reste 100% vivante & active après avoir encaissé des dégâts (zéro blocage !)
                    activeState.angle = (activeState.angle + 54) % 360;
                    activeState.countdown = activeState.interval;
                    activeState.lastAutoShotAt = Date.now() - 1200;
                    if (!autonomousTimer) startAutonomousZumaLoop();
                    renderCenterZumaBoss();
                    renderPedestalBar();
                    return;
                }

                // Pas touché ce tour -> décrémenter le tir
                activeState.countdown -= 1;
                if (activeState.countdown <= 0) {
                    executeAction();
                } else {
                    // Petite rotation d'observation pendant la charge
                    activeState.angle = (activeState.angle + 72) % 360;
                    renderCenterZumaBoss();
                    renderPedestalBar();
                }
                return;
            }

            // Si étourdi, on récupère un tour
            if (activeState.stunned > 0) {
                activeState.stunned -= 1;
                if (activeState.stunned === 0 && ['bird', 'mouse', 'rabbit', 'crab', 'mystery'].includes(spec.id)) {
                    const spot = pickRandomNormalCell();
                    if (spot) activeState.pos = { r: spot.r, c: spot.c };
                }
                renderBoardToken();
                renderPedestalBar();
                return;
            }

            // Vérifier si contré ce tour
            let hit = false;
            if (['monkey', 'fire_boss', 'tornado'].includes(spec.id)) {
                hit = comboCount >= 2 || usedSuperCombo;
            } else {
                hit = usedSuperCombo || isAdjacentOrSame(activeState.pos, destroyedCells);
            }

            if (hit) {
                const dmg = usedSuperCombo ? 2 : 1;
                activeState.hp -= dmg;
                if (activeState.hp <= 0) {
                    rewardAndStun();
                    return;
                }
                const rect = boardTokenEl ? boardTokenEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: 200, width: 0 };
                gameApi.showFloatingText(rect.left + rect.width / 2, rect.top - 10, `${spec.emoji} TOUCHÉ ! Encore 1 coup !`, '#FFD700');
                renderPedestalBar();
                return;
            }

            // Sinon, avance du compte à rebours
            activeState.countdown -= 1;
            if (activeState.countdown <= 0) {
                executeAction();
            } else {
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
                renderPedestalBar();
            }
        },

        setPaused(paused) {
            if (!activeState) return;
            if (paused) {
                pausedAt = Date.now();
            } else if (pausedAt > 0) {
                // Décale lastAutoShotAt de la durée exacte de la pause pour que la Tortue ne tire pas instantanément à la reprise !
                const delta = Date.now() - pausedAt;
                if (activeState.lastAutoShotAt) {
                    activeState.lastAutoShotAt += delta;
                }
                pausedAt = 0;
            }
        },

        reposition() {
            positionCenterBoss();
            positionBoardToken();
        },

        cleanup
    };
})();
