// ============================================================================
// DABALI GAME v8.0 — MOTEUR PHYSIQUE CANVAS 2D 60 FPS POUR DIORAMAS 3D
// - Vraies pierres & galets 3D individuels avec gravité, rebonds & éboulements
// - Eau & lave fluides multicouches + bulles de magma + éclaboussures réelles
// - Poutre de pont suspendu qui plie et vibre sous le poids des rochers
// - Ambiance vivante du village en terre battue (braises, torches, poussière)
// - Ultra-léger (< 15 Ko), DPR adaptatif Éco-GPU, 100% Pause-safe !
// ============================================================================
(function () {
    'use strict';

    function makePebblePalette(idx) {
        const palettes = [
            { hi: '#E2E8F0', mid: '#64748B', lo: '#1E293B' },
            { hi: '#CBD5E1', mid: '#475569', lo: '#0F172A' },
            { hi: '#FDE68A', mid: '#B45309', lo: '#451A03' },
            { hi: '#D6D3D1', mid: '#78716C', lo: '#292524' }
        ];
        return palettes[idx % palettes.length];
    }

    function drawShadedRock(ctx, x, y, r, pal, rot) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot || 0);
        // Corps principal arrondi/facetté
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.12, r * 0.88, 0, 0, Math.PI * 2);
        ctx.fillStyle = pal.mid;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = pal.lo;
        ctx.stroke();
        // Reflet spéculaire 3D
        ctx.beginPath();
        ctx.ellipse(-r * 0.3, -r * 0.28, r * 0.42, r * 0.25, -0.35, 0, Math.PI * 2);
        ctx.fillStyle = pal.hi;
        ctx.globalAlpha = 0.72;
        ctx.fill();
        ctx.restore();
    }

    function createTrapScene(viewportEl, mode, hazard = 'none') {
        if (!viewportEl) return null;
        const canvas = document.createElement('canvas');
        canvas.className = 'diorama-physics-canvas';
        viewportEl.appendChild(canvas);

        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        let w = 320;
        let h = 136;
        let dpr = 1;
        let elapsed = 0;
        let lastFluidRatio = 0;

        // Pierres empilées + pierres qui tombent avec gravité + particules/éclaboussures
        const staticRocks = [];
        const fallingRocks = [];
        const droplets = [];
        const bubbles = [];
        const embers = [];

        function resize() {
            const rect = viewportEl.getBoundingClientRect();
            w = Math.max(200, Math.round(rect.width || 320));
            h = Math.max(100, Math.round(rect.height || 136));
            const eco = document.body && document.body.classList.contains('eco-gpu-mode');
            dpr = eco ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        function seedRocks() {
            staticRocks.length = 0;
            const total = 44;
            if (mode === 'hanging_heart') {
                // Pierres empilées en dôme sur la poutre suspendue (x: 11%..53%, y: 8%..34%)
                for (let i = 0; i < total; i++) {
                    const col = i % 9;
                    const row = Math.floor(i / 9);
                    const rx = 0.13 + (col / 8.5) * 0.39 + (Math.random() - 0.5) * 0.02;
                    const arch = Math.sin((col / 8) * Math.PI) * 0.09;
                    const ry = 0.33 - row * 0.046 - arch * (row / 4);
                    staticRocks.push({
                        nx: rx,
                        ny: Math.max(0.06, ry),
                        r: 4.5 + Math.random() * 2.6,
                        rot: (Math.random() - 0.5) * 1.4,
                        pal: makePebblePalette(i),
                        alive: true
                    });
                }
            } else {
                // Chambre verticale de rochers (rockfall_lava & overhead_tunnel : x: 45%..77%, y: 12%..86%)
                for (let i = 0; i < total; i++) {
                    const col = i % 7;
                    const row = Math.floor(i / 7);
                    staticRocks.push({
                        nx: 0.46 + (col / 6.6) * 0.29 + (Math.random() - 0.5) * 0.02,
                        ny: 0.85 - row * 0.105 + (Math.random() - 0.5) * 0.02,
                        r: 5.0 + Math.random() * 2.8,
                        rot: (Math.random() - 0.5) * 1.6,
                        pal: makePebblePalette(i),
                        alive: true
                    });
                }
            }
        }

        function seedAmbient() {
            bubbles.length = 0;
            embers.length = 0;
            for (let i = 0; i < 12; i++) {
                bubbles.push({
                    nx: Math.random(),
                    phase: Math.random() * Math.PI * 2,
                    r: 2 + Math.random() * 3.2,
                    speed: 1.5 + Math.random() * 2.0
                });
            }
            for (let i = 0; i < 16; i++) {
                embers.push({
                    x: Math.random(),
                    y: Math.random(),
                    vy: 0.08 + Math.random() * 0.14,
                    r: 1.2 + Math.random() * 1.8,
                    alpha: 0.4 + Math.random() * 0.5
                });
            }
        }

        resize();
        seedRocks();
        seedAmbient();

        function syncRemainingRatio(ratio01) {
            const clamped = Math.max(0, Math.min(1, ratio01));
            const targetAlive = Math.ceil(clamped * staticRocks.length);
            let currentAlive = staticRocks.filter(r => r.alive).length;

            // Faire tomber physiquement les pierres en trop (gravité + rebond + éclaboussure) !
            while (currentAlive > targetAlive) {
                const idx = staticRocks.findIndex(r => r.alive);
                if (idx === -1) break;
                const rk = staticRocks[idx];
                rk.alive = false;
                currentAlive--;
                fallingRocks.push({
                    x: rk.nx * w,
                    y: rk.ny * h,
                    vx: (Math.random() - 0.5) * 70,
                    vy: -25 - Math.random() * 45,
                    r: rk.r,
                    rot: rk.rot,
                    vrot: (Math.random() - 0.5) * 9,
                    pal: rk.pal,
                    splashed: false
                });
            }
        }

        function triggerImpactBurst(xNorm, yNorm, color = '#FDE047') {
            const cx = xNorm * w;
            const cy = yNorm * h;
            for (let i = 0; i < 12; i++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 35 + Math.random() * 90;
                droplets.push({
                    x: cx,
                    y: cy,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd - 35,
                    r: 1.8 + Math.random() * 2.4,
                    color,
                    life: 0.55 + Math.random() * 0.35
                });
            }
        }

        function drawFluidWaves(x0, widthPx, topY, bottomY, isLava, agitation01 = 0) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(x0, topY - 12, widthPx, bottomY - topY + 16);
            ctx.clip();

            const ampBoost = 1 + agitation01 * 0.95;
            const spdBoost = 1 + agitation01 * 0.85;
            const layers = isLava
                ? [
                    { color: 'rgba(153, 27, 27, 0.94)', amp: 3.5 * ampBoost, freq: 0.045, spd: 2.8 * spdBoost, dy: 4 },
                    { color: 'rgba(234, 88, 12, 0.92)', amp: 4.2 * ampBoost, freq: 0.06,  spd: -3.4 * spdBoost, dy: 0 },
                    { color: 'rgba(253, 224, 71, 0.9)', amp: 2.6 * ampBoost, freq: 0.08,  spd: 4.5 * spdBoost, dy: -1, thin: true }
                ]
                : [
                    { color: 'rgba(3, 105, 161, 0.88)',  amp: 3.2 * ampBoost, freq: 0.038, spd: 2.4 * spdBoost, dy: 4 },
                    { color: 'rgba(14, 165, 233, 0.86)', amp: 3.8 * ampBoost, freq: 0.052, spd: -3.2 * spdBoost, dy: 0 },
                    { color: 'rgba(224, 242, 254, 0.92)', amp: 2.4 * ampBoost, freq: 0.075, spd: 4.4 * spdBoost, dy: -1, thin: true }
                ];

            layers.forEach(L => {
                ctx.beginPath();
                ctx.moveTo(x0, bottomY);
                for (let px = 0; px <= widthPx + 6; px += 8) {
                    const wy = topY + L.dy + Math.sin(px * L.freq + elapsed * L.spd) * L.amp;
                    ctx.lineTo(x0 + px, wy);
                }
                if (L.thin) {
                    ctx.strokeStyle = L.color;
                    ctx.lineWidth = 2.6;
                    ctx.stroke();
                } else {
                    ctx.lineTo(x0 + widthPx, bottomY);
                    ctx.closePath();
                    ctx.fillStyle = L.color;
                    ctx.fill();
                }
            });

            // Bulles de magma / écume vivantes
            bubbles.forEach(b => {
                const bx = x0 + b.nx * widthPx;
                const cycle = (elapsed * b.speed + b.phase) % 3;
                if (cycle < 1.2) {
                    const by = topY + 6 + (1.2 - cycle) * 14;
                    ctx.beginPath();
                    ctx.arc(bx, by, b.r * (0.6 + cycle * 0.4), 0, Math.PI * 2);
                    ctx.fillStyle = isLava ? 'rgba(254, 240, 138, 0.82)' : 'rgba(224, 242, 254, 0.72)';
                    ctx.fill();
                }
            });

            ctx.restore();
        }

        function update(dtSec, { dangerPct = 0, rocksRatio = 1 } = {}) {
            elapsed += dtSec;
            ctx.clearRect(0, 0, w, h);

            // 1. Poutre qui plie et tremble sur 'hanging_heart'
            if (mode === 'hanging_heart') {
                const bend = Math.min(7, rocksRatio * 6.5) + Math.sin(elapsed * 14) * (dangerPct > 60 ? 1.4 : 0.4);
                const x1 = w * 0.09, x2 = w * 0.55, y0 = h * 0.35;
                ctx.save();
                ctx.strokeStyle = '#78350F';
                ctx.lineWidth = 9;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(x1, y0);
                ctx.quadraticCurveTo((x1 + x2) / 2, y0 + bend, x2, y0);
                ctx.stroke();
                ctx.strokeStyle = '#D97706';
                ctx.lineWidth = 5;
                ctx.stroke();
                ctx.restore();
            }

            // 2. Pierres statiques empilées (avec micro-vibration quand danger monte)
            const tremor = dangerPct > 55 ? Math.sin(elapsed * 26) * 0.9 : 0;
            for (let i = 0; i < staticRocks.length; i++) {
                const rk = staticRocks[i];
                if (!rk.alive) continue;
                const bendY = mode === 'hanging_heart' ? Math.sin(((rk.nx - 0.1) / 0.45) * Math.PI) * Math.min(6, rocksRatio * 6) : 0;
                drawShadedRock(ctx, rk.nx * w + tremor, rk.ny * h + bendY, rk.r, rk.pal, rk.rot);
            }

            // 3. Calcul dynamique du niveau d'eau / lave qui MONTE vraiment avec le danger !
            const danger01 = Math.max(0, Math.min(1, dangerPct / 100));
            const hasRisingWater = mode === 'hanging_heart' || (mode === 'overhead_tunnel' && hazard === 'water');
            const hasRisingLava = mode === 'rockfall_lava';
            const fluidRatio = hasRisingLava
                ? Math.min(0.84, 0.18 + danger01 * 0.64)
                : (hasRisingWater ? Math.min(0.82, 0.20 + danger01 * 0.60) : 0);
            lastFluidRatio = fluidRatio;
            const waterLineY = fluidRatio > 0 ? h * (1 - fluidRatio) : h * 0.96;

            // 4. Pierres qui tombent avec gravité réelle + éclaboussures à la vraie ligne d'eau !
            for (let i = fallingRocks.length - 1; i >= 0; i--) {
                const fr = fallingRocks[i];
                fr.vy += 520 * dtSec;
                fr.x += fr.vx * dtSec;
                fr.y += fr.vy * dtSec;
                fr.rot += fr.vrot * dtSec;
                drawShadedRock(ctx, fr.x, fr.y, fr.r, fr.pal, fr.rot);

                if ((hasRisingWater || hasRisingLava) && !fr.splashed && fr.y >= waterLineY) {
                    fr.splashed = true;
                    const splashCol = hasRisingLava ? '#FEF08A' : '#E0F2FE';
                    for (let s = 0; s < 6; s++) {
                        droplets.push({
                            x: fr.x,
                            y: waterLineY,
                            vx: (Math.random() - 0.5) * 75,
                            vy: -42 - Math.random() * 58,
                            r: 2 + Math.random() * 2.2,
                            color: splashCol,
                            life: 0.48
                        });
                    }
                }
                if (fr.y > h + 20) fallingRocks.splice(i, 1);
            }

            // 5. Fluides animés qui MONTENT réellement (eau sur Pont Suspendu & Tunnel Croco, lave sur Maquis) !
            if (hasRisingLava) {
                const lavaH = h * fluidRatio;
                drawFluidWaves(0, w * 0.46, h - lavaH, h, true, danger01);
            } else if (hasRisingWater) {
                const waterH = h * fluidRatio;
                drawFluidWaves(0, w, h - waterH, h, false, danger01);
                // Éclaboussures spontanées quand l'eau devient agitée (> 45% danger)
                if (danger01 > 0.45 && Math.random() < dtSec * (4 + danger01 * 10)) {
                    droplets.push({
                        x: Math.random() * w,
                        y: waterLineY,
                        vx: (Math.random() - 0.5) * 40,
                        vy: -28 - Math.random() * 42,
                        r: 1.8 + Math.random() * 1.8,
                        color: '#E0F2FE',
                        life: 0.4
                    });
                }
            }

            // 5. Braises / poussières lumineuses flottantes
            embers.forEach(em => {
                em.y -= em.vy * dtSec;
                if (em.y < 0) { em.y = 1; em.x = Math.random(); }
                ctx.beginPath();
                ctx.arc(em.x * w, em.y * h, em.r, 0, Math.PI * 2);
                ctx.fillStyle = mode === 'rockfall_lava' ? `rgba(253, 224, 71, ${em.alpha})` : `rgba(255, 247, 237, ${em.alpha * 0.65})`;
                ctx.fill();
            });

            // 6. Gouttes d'éclaboussures & étincelles d'impact
            for (let i = droplets.length - 1; i >= 0; i--) {
                const d = droplets[i];
                d.life -= dtSec;
                if (d.life <= 0) { droplets.splice(i, 1); continue; }
                d.vy += 260 * dtSec;
                d.x += d.vx * dtSec;
                d.y += d.vy * dtSec;
                ctx.save();
                ctx.globalAlpha = Math.max(0, Math.min(1, d.life * 2));
                ctx.fillStyle = d.color;
                ctx.beginPath();
                ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }

        function getFluidLevelNorm() { return lastFluidRatio; }

        function destroy() {
            if (canvas.parentNode) canvas.remove();
        }

        return { resize, syncRemainingRatio, triggerImpactBurst, update, getFluidLevelNorm, destroy };
    }

    // Ambiance vivante du Village en Terre Battue (braises, torches, poussières dorées, auras de sorts)
    function createVillageAmbient(viewportEl) {
        if (!viewportEl) return null;
        const canvas = document.createElement('canvas');
        canvas.className = 'diorama-physics-canvas';
        viewportEl.appendChild(canvas);
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        let w = 320, h = 132, dpr = 1, elapsed = 0;
        const motes = Array.from({ length: 18 }, () => ({
            x: Math.random(),
            y: Math.random(),
            vx: 0.015 + Math.random() * 0.025,
            vy: -0.02 - Math.random() * 0.04,
            r: 1.2 + Math.random() * 2.0,
            hue: Math.random() > 0.4 ? '#FDE047' : '#FB923C'
        }));
        const flashes = [];

        function resize() {
            const rect = viewportEl.getBoundingClientRect();
            w = Math.max(200, Math.round(rect.width || 320));
            h = Math.max(96, Math.round(rect.height || 132));
            const eco = document.body && document.body.classList.contains('eco-gpu-mode');
            dpr = eco ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resize();

        function spawnShieldPulse(xPct, yPct, color = '#A855F7') {
            flashes.push({ x: (xPct / 100) * w, y: (yPct / 100) * h, r: 8, maxR: 34, color, alpha: 1 });
        }

        function update(dtSec) {
            elapsed += dtSec;
            ctx.clearRect(0, 0, w, h);

            // Lueur chaude vacillante des torches du village aux 2 coins
            const flicker = 0.22 + Math.sin(elapsed * 9) * 0.05;
            [0.06, 0.94].forEach(nx => {
                const g = ctx.createRadialGradient(nx * w, h * 0.16, 2, nx * w, h * 0.16, 46);
                g.addColorStop(0, `rgba(253, 224, 71, ${flicker + 0.18})`);
                g.addColorStop(1, 'rgba(234, 88, 12, 0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(nx * w, h * 0.16, 46, 0, Math.PI * 2);
                ctx.fill();
            });

            // Poussières dorées & braises du village qui dansent
            motes.forEach(m => {
                m.x += m.vx * dtSec;
                m.y += m.vy * dtSec;
                if (m.x > 1) m.x = 0;
                if (m.y < 0) { m.y = 1; m.x = Math.random(); }
                ctx.globalAlpha = 0.55;
                ctx.fillStyle = m.hue;
                ctx.beginPath();
                ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
                ctx.fill();
            });
            ctx.globalAlpha = 1;

            // Ondes de bouclier magique des Sorciers
            for (let i = flashes.length - 1; i >= 0; i--) {
                const f = flashes[i];
                f.r += (f.maxR - f.r) * 0.22;
                f.alpha -= dtSec * 2.2;
                if (f.alpha <= 0) { flashes.splice(i, 1); continue; }
                ctx.save();
                ctx.globalAlpha = f.alpha;
                ctx.strokeStyle = f.color;
                ctx.lineWidth = 3.5;
                ctx.beginPath();
                ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
        }

        function destroy() {
            if (canvas.parentNode) canvas.remove();
        }

        return { resize, spawnShieldPulse, update, destroy };
    }

    // =========================================================================
    // NOUVEAU MODE A (Capture 2) : 3 CABINES INONDÉES + JAUGE D'AIR (O₂ 🫧)
    // 3 vrais personnages articulés côte à côte dans 3 compartiments étanches !
    // =========================================================================
    function createTripleChambersScene(viewportEl, heroes = ['chef', 'mama', 'yao']) {
        if (!viewportEl) return null;
        const canvas = document.createElement('canvas');
        canvas.className = 'diorama-physics-canvas';
        viewportEl.appendChild(canvas);
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        let w = 320, h = 136, dpr = 1, elapsed = 0;
        let lastMaxFluid = 0;
        const bubbles = Array.from({ length: 24 }, (_, i) => ({
            chamber: i % 3,
            nx: 0.15 + Math.random() * 0.7,
            ny: Math.random(),
            r: 1.4 + Math.random() * 2.2,
            spd: 0.35 + Math.random() * 0.45
        }));
        const splashes = [];

        function resize() {
            const rect = viewportEl.getBoundingClientRect();
            w = Math.max(220, Math.round(rect.width || 320));
            h = Math.max(108, Math.round(rect.height || 136));
            const eco = document.body && document.body.classList.contains('eco-gpu-mode');
            dpr = eco ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resize();

        function triggerImpactBurst(xNorm, yNorm, color = '#38BDF8') {
            const cx = xNorm * w, cy = yNorm * h;
            for (let i = 0; i < 10; i++) {
                const a = Math.random() * Math.PI * 2;
                const spd = 30 + Math.random() * 70;
                splashes.push({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 30, r: 2 + Math.random() * 2, color, life: 0.48 });
            }
        }

        function update(dtSec, { chambers = [] } = {}) {
            elapsed += dtSec;
            ctx.clearRect(0, 0, w, h);

            const wallW = 7;
            const colW = (w - wallW * 4) / 3;
            const topPad = 4;
            const floorY = h - 7;
            const innerH = floorY - topPad;
            let maxF = 0;

            // Fond des 3 cabines + cloisons violettes/bois 3D (fidèle à la capture 2 !)
            for (let i = 0; i < 3; i++) {
                const ch = chambers[i] || { waterPct: 20, airPct: 100, saved: false, blocksLeft: 30 };
                const x0 = wallW + i * (colW + wallW);
                const waterNorm = ch.saved ? 0.04 : Math.max(0.06, Math.min(0.95, (ch.waterPct || 0) / 100));
                if (!ch.saved && waterNorm > maxF) maxF = waterNorm;

                // Mur intérieur de la cabine
                const bgGrad = ctx.createLinearGradient(x0, topPad, x0, floorY);
                bgGrad.addColorStop(0, ch.saved ? '#14532D' : '#3B3626');
                bgGrad.addColorStop(1, ch.saved ? '#052E16' : '#262218');
                ctx.fillStyle = bgGrad;
                ctx.fillRect(x0, topPad, colW, innerH);

                // Trappe / fenêtre de vidange en bas de la cabine
                const hatchW = colW * 0.58;
                const hatchH = 18;
                const hatchX = x0 + (colW - hatchW) / 2;
                const hatchY = floorY - hatchH - 4;
                ctx.fillStyle = ch.saved ? '#10B981' : '#1E1B4B';
                ctx.fillRect(hatchX, hatchY, hatchW, hatchH);
                ctx.strokeStyle = ch.saved ? '#A7F3D0' : '#A855F7';
                ctx.lineWidth = 2.5;
                ctx.strokeRect(hatchX, hatchY, hatchW, hatchH);
                if (ch.saved) {
                    ctx.fillStyle = '#ECFDF5';
                    ctx.font = 'bold 9px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText('OUVERT ✓', x0 + colW / 2, hatchY + 12);
                }

                // Vrai personnage articulé 2.5D dans sa cabine !
                const heroId = heroes[i] || ['chef', 'mama', 'yao'][i];
                let pose = 'idle';
                if (ch.saved) pose = 'saved';
                else if (ch.airPct <= 0) pose = 'drown';
                else if (waterNorm >= 0.58) pose = ch.airPct < 55 ? 'drown' : 'swim';
                else if (waterNorm >= 0.30) pose = 'panic';

                const charY = floorY - 2 - (waterNorm > 0.65 && !ch.saved ? (waterNorm - 0.65) * 14 : 0);
                if (window.DabaliRig && typeof window.DabaliRig.drawCharacter === 'function') {
                    window.DabaliRig.drawCharacter(ctx, {
                        hero: heroId,
                        x: x0 + colW * 0.5,
                        y: charY,
                        heightPx: Math.min(98, innerH * 0.88),
                        facing: i === 2 ? -1 : 1,
                        t: elapsed,
                        pose,
                        submerged01: ch.saved ? 0 : waterNorm,
                        airPct: ch.airPct,
                        phase: i * 1.4
                    });
                }

                // Eau qui monte PAR-DESSUS le personnage avec vagues translucides réalistes !
                const waterH = innerH * waterNorm;
                const waterTopY = floorY - waterH;
                if (waterH > 3) {
                    ctx.save();
                    ctx.beginPath();
                    ctx.rect(x0, topPad, colW, innerH);
                    ctx.clip();

                    const agitation = 1 + waterNorm * 1.2;
                    ctx.beginPath();
                    ctx.moveTo(x0, floorY);
                    for (let px = 0; px <= colW + 4; px += 6) {
                        const wy = waterTopY + Math.sin(px * 0.08 + elapsed * (3.2 * agitation) + i) * (2.4 * agitation);
                        ctx.lineTo(x0 + px, wy);
                    }
                    ctx.lineTo(x0 + colW, floorY);
                    ctx.closePath();
                    ctx.fillStyle = ch.airPct < 35 && !ch.saved ? 'rgba(14, 116, 144, 0.72)' : 'rgba(14, 165, 233, 0.64)';
                    ctx.fill();

                    // Crête d'écume blanche
                    ctx.beginPath();
                    for (let px = 0; px <= colW + 4; px += 6) {
                        const wy = waterTopY + Math.sin(px * 0.08 + elapsed * (3.2 * agitation) + i) * (2.4 * agitation);
                        if (px === 0) ctx.moveTo(x0 + px, wy);
                        else ctx.lineTo(x0 + px, wy);
                    }
                    ctx.strokeStyle = 'rgba(224, 242, 254, 0.92)';
                    ctx.lineWidth = 2.2;
                    ctx.stroke();

                    // Bulles d'air 🫧 qui remontent quand le personnage est immergé !
                    bubbles.forEach(b => {
                        if (b.chamber !== i) return;
                        b.ny -= b.spd * dtSec;
                        if (b.ny < 0) { b.ny = 1; b.nx = 0.25 + Math.random() * 0.5; }
                        const by = waterTopY + b.ny * waterH;
                        if (by > waterTopY + 2 && by < floorY - 2) {
                            ctx.beginPath();
                            ctx.arc(x0 + b.nx * colW, by, b.r, 0, Math.PI * 2);
                            ctx.fillStyle = 'rgba(224, 242, 254, 0.78)';
                            ctx.fill();
                        }
                    });
                    ctx.restore();
                }

                // Alerte rouge clignotante sur la cabine si l'air O₂ < 35 % !
                if (!ch.saved && ch.airPct < 35) {
                    const pulse = 0.25 + Math.abs(Math.sin(elapsed * 8)) * 0.45;
                    ctx.strokeStyle = `rgba(239, 68, 68, ${pulse.toFixed(2)})`;
                    ctx.lineWidth = 3;
                    ctx.strokeRect(x0 + 1.5, topPad + 1.5, colW - 3, innerH - 3);
                }
            }
            lastMaxFluid = maxF;

            // Cloisons 3D épaisses entre les 3 cabines + sol
            ctx.fillStyle = '#9333EA';
            for (let p = 0; p <= 3; p++) {
                const px = p * (colW + wallW);
                const pGrad = ctx.createLinearGradient(px, 0, px + wallW, 0);
                pGrad.addColorStop(0, '#C084FC');
                pGrad.addColorStop(0.5, '#7E22CE');
                pGrad.addColorStop(1, '#4C1D95');
                ctx.fillStyle = pGrad;
                ctx.fillRect(px, 0, wallW, h);
            }
            ctx.fillStyle = '#6B21A8';
            ctx.fillRect(0, floorY, w, h - floorY);

            // Éclaboussures
            for (let i = splashes.length - 1; i >= 0; i--) {
                const s = splashes[i];
                s.life -= dtSec;
                if (s.life <= 0) { splashes.splice(i, 1); continue; }
                s.vy += 240 * dtSec;
                s.x += s.vx * dtSec;
                s.y += s.vy * dtSec;
                ctx.fillStyle = s.color;
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        return {
            resize,
            syncRemainingRatio() {},
            triggerImpactBurst,
            update,
            getFluidLevelNorm() { return lastMaxFluid; },
            destroy() { if (canvas.parentNode) canvas.remove(); }
        };
    }

    // =========================================================================
    // NOUVEAU MODE B (Capture 1) : BALLON GÉANT SOUS PRESSION & POINTE MÉTAL !
    // =========================================================================
    function createBalloonSpikeScene(viewportEl, hero = 'mama') {
        if (!viewportEl) return null;
        const canvas = document.createElement('canvas');
        canvas.className = 'diorama-physics-canvas';
        viewportEl.appendChild(canvas);
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        let w = 320, h = 136, dpr = 1, elapsed = 0;
        const sparks = [];

        function resize() {
            const rect = viewportEl.getBoundingClientRect();
            w = Math.max(220, Math.round(rect.width || 320));
            h = Math.max(108, Math.round(rect.height || 136));
            const eco = document.body && document.body.classList.contains('eco-gpu-mode');
            dpr = eco ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resize();

        function triggerImpactBurst(xNorm, yNorm, color = '#FDE047') {
            const cx = xNorm * w, cy = yNorm * h;
            for (let i = 0; i < 12; i++) {
                const a = Math.random() * Math.PI * 2;
                const spd = 40 + Math.random() * 80;
                sparks.push({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 20, r: 2 + Math.random() * 2.2, color, life: 0.5 });
            }
        }

        function update(dtSec, { dangerPct = 0, heroProg = 0, saved = false, caught = false } = {}) {
            elapsed += dtSec;
            ctx.clearRect(0, 0, w, h);

            const floorY = h - 10;
            const d01 = Math.max(0, Math.min(1, dangerPct / 100));

            // Mur de briques vertes (fidèle à la capture 1 !)
            ctx.fillStyle = '#3F6212';
            ctx.fillRect(0, 0, w, floorY);
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
            ctx.lineWidth = 1;
            for (let row = 0; row < floorY; row += 12) {
                const off = (Math.floor(row / 12) % 2) * 14;
                for (let col = -14; col < w; col += 28) {
                    ctx.strokeRect(col + off, row, 28, 12);
                }
            }
            // Sol beige 3D
            ctx.fillStyle = '#D97706';
            ctx.fillRect(0, floorY, w, h - floorY);
            ctx.fillStyle = '#FDE68A';
            ctx.fillRect(0, floorY, w, 3);

            // Tuyau bleu d'alimentation d'air en haut à droite
            const pipeX = w * 0.62;
            ctx.save();
            ctx.strokeStyle = '#0284C7';
            ctx.lineWidth = 16;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(w + 6, 18);
            ctx.lineTo(pipeX, 18);
            ctx.lineTo(pipeX, 30);
            ctx.stroke();
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = 6;
            ctx.stroke();
            ctx.restore();

            // Pointe métallique chromée en bas sous le ballon !
            const spikeTipY = floorY - 34;
            const spikeGrad = ctx.createLinearGradient(pipeX - 12, floorY, pipeX + 12, floorY);
            spikeGrad.addColorStop(0, '#64748B');
            spikeGrad.addColorStop(0.45, '#F8FAFC');
            spikeGrad.addColorStop(1, '#334155');
            ctx.fillStyle = spikeGrad;
            ctx.beginPath();
            ctx.moveTo(pipeX - 13, floorY);
            ctx.lineTo(pipeX, spikeTipY);
            ctx.lineTo(pipeX + 13, floorY);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#F59E0B';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(pipeX - 14, floorY - 1);
            ctx.lineTo(pipeX + 14, floorY - 1);
            ctx.stroke();

            // Ballon rouge géant 3D qui gonfle et descend vers la pointe !
            if (!caught) {
                const baseR = 16 + d01 * 26;
                const wobble = Math.sin(elapsed * (7 + d01 * 18)) * (1.2 + d01 * 2.5);
                const balloonCy = 34 + baseR * 0.85;
                const bGrad = ctx.createRadialGradient(pipeX - baseR * 0.3, balloonCy - baseR * 0.3, 3, pipeX, balloonCy, baseR * 1.1);
                bGrad.addColorStop(0, '#FCA5A5');
                bGrad.addColorStop(0.35, '#EF4444');
                bGrad.addColorStop(1, '#7F1D1D');
                ctx.fillStyle = bGrad;
                ctx.beginPath();
                ctx.ellipse(pipeX + wobble * 0.4, balloonCy, baseR * 0.92 + wobble * 0.3, baseR * 1.05, 0, 0, Math.PI * 2);
                ctx.fill();
                // Reflet brillant
                ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
                ctx.beginPath();
                ctx.ellipse(pipeX - baseR * 0.32, balloonCy - baseR * 0.34, baseR * 0.22, baseR * 0.35, -0.4, 0, Math.PI * 2);
                ctx.fill();
            } else {
                // Explosion BOUM !
                ctx.fillStyle = '#EF4444';
                ctx.font = '900 22px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('💥 BOUM !', pipeX, floorY - 40);
            }

            // Vrai personnage articulé 2.5D qui recule / court vers la sortie !
            const heroX = w * (0.24 + heroProg * 0.56);
            const pose = saved ? 'saved' : (caught ? 'drown' : (heroProg > 0.05 ? 'run' : (d01 > 0.35 ? 'panic' : 'idle')));
            if (window.DabaliRig && typeof window.DabaliRig.drawCharacter === 'function') {
                window.DabaliRig.drawCharacter(ctx, {
                    hero,
                    x: heroX,
                    y: floorY,
                    heightPx: Math.min(90, h * 0.74),
                    facing: 1,
                    t: elapsed,
                    pose
                });
            }

            for (let i = sparks.length - 1; i >= 0; i--) {
                const s = sparks[i];
                s.life -= dtSec;
                if (s.life <= 0) { sparks.splice(i, 1); continue; }
                s.vy += 240 * dtSec;
                s.x += s.vx * dtSec;
                s.y += s.vy * dtSec;
                ctx.fillStyle = s.color;
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        return {
            resize,
            syncRemainingRatio() {},
            triggerImpactBurst,
            update,
            getFluidLevelNorm() { return 0; },
            destroy() { if (canvas.parentNode) canvas.remove(); }
        };
    }

    // =========================================================================
    // NOUVEAU MODE C (Capture 3) : PYTHON ARTICULÉ EN S + ESCALIER DE BLOCS !
    // =========================================================================
    function createSerpentStairScene(viewportEl, hero = 'moussa') {
        if (!viewportEl) return null;
        const canvas = document.createElement('canvas');
        canvas.className = 'diorama-physics-canvas';
        viewportEl.appendChild(canvas);
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        let w = 320, h = 136, dpr = 1, elapsed = 0;
        const debris = [];

        function resize() {
            const rect = viewportEl.getBoundingClientRect();
            w = Math.max(220, Math.round(rect.width || 320));
            h = Math.max(108, Math.round(rect.height || 136));
            const eco = document.body && document.body.classList.contains('eco-gpu-mode');
            dpr = eco ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resize();

        function triggerImpactBurst(xNorm, yNorm, color = '#FACC15') {
            const cx = xNorm * w, cy = yNorm * h;
            for (let i = 0; i < 10; i++) {
                const a = Math.random() * Math.PI * 2;
                const spd = 35 + Math.random() * 75;
                debris.push({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 25, r: 2.4, color, life: 0.45 });
            }
        }

        // Courbe en S du conduit du Python géant (p = 0 -> 1)
        function sampleSerpentCurve(p) {
            const t = Math.max(0, Math.min(1, p));
            // De haut-droite (0.86, 0.16) -> courbe S -> descend vers le héros en bas-gauche (0.18, 0.72)
            const x = w * (0.86 - t * 0.68 + Math.sin(t * Math.PI * 2.2) * 0.08);
            const y = h * (0.16 + t * 0.58 - Math.sin(t * Math.PI * 2.0) * 0.13);
            return { x, y };
        }

        function update(dtSec, { dangerPct = 0, rocksRatio = 1, heroProg = 0, saved = false, caught = false } = {}) {
            elapsed += dtSec;
            ctx.clearRect(0, 0, w, h);

            // Décor mur de bois/pierre sculpté (fidèle à la capture 3 !)
            const bgGrad = ctx.createLinearGradient(0, 0, w, h);
            bgGrad.addColorStop(0, '#A39864');
            bgGrad.addColorStop(1, '#716841');
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, w, h);

            // Conduit sombre en S creusé dans la paroi
            ctx.save();
            ctx.strokeStyle = '#3F2E1E';
            ctx.lineWidth = 24;
            ctx.lineCap = 'round';
            ctx.beginPath();
            for (let i = 0; i <= 24; i++) {
                const pt = sampleSerpentCurve(i / 24);
                if (i === 0) ctx.moveTo(pt.x, pt.y);
                else ctx.lineTo(pt.x, pt.y);
            }
            ctx.stroke();
            ctx.restore();

            // Escalier de blocs colorés à droite qui s'effrite au fur et à mesure !
            const totalSteps = 5;
            const remainingBlocks = Math.ceil(rocksRatio * 15);
            const blockColors = ['#EF4444', '#84CC16', '#06B6D4', '#F59E0B'];
            let bIdx = 0;
            for (let step = 0; step < totalSteps; step++) {
                const blocksInStep = step + 1;
                const bxBase = w * 0.44 + step * (w * 0.105);
                for (let k = 0; k < blocksInStep; k++) {
                    bIdx++;
                    if (bIdx > remainingBlocks) continue;
                    const by = h - 18 - k * 14;
                    ctx.fillStyle = blockColors[(step + k) % blockColors.length];
                    ctx.fillRect(bxBase, by, w * 0.095, 12);
                    ctx.strokeStyle = 'rgba(15, 23, 42, 0.6)';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(bxBase, by, w * 0.095, 12);
                }
            }

            // Python géant articulé 3D (18 segments + tête yeux verts fluo) !
            const d01 = Math.max(0, Math.min(1, dangerPct / 100));
            const headP = 0.25 + d01 * 0.75;
            const segCount = 16;
            for (let s = segCount; s >= 1; s--) {
                const sp = Math.max(0, headP - s * 0.036);
                const pt = sampleSerpentCurve(sp);
                const r = 9.5 - (s / segCount) * 3.2;
                ctx.fillStyle = s % 2 === 0 ? '#4B5563' : '#374151';
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#111827';
                ctx.lineWidth = 1.2;
                ctx.stroke();
            }
            // Tête du serpent
            const headPt = sampleSerpentCurve(headP);
            const prevPt = sampleSerpentCurve(Math.max(0, headP - 0.04));
            const headAng = Math.atan2(headPt.y - prevPt.y, headPt.x - prevPt.x);
            ctx.save();
            ctx.translate(headPt.x, headPt.y);
            ctx.rotate(headAng);
            ctx.fillStyle = '#374151';
            ctx.beginPath();
            ctx.ellipse(0, 0, 14, 9.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#111827';
            ctx.lineWidth = 1.4;
            ctx.stroke();
            // Yeux verts lumineux !
            ctx.fillStyle = '#A3E635';
            ctx.beginPath();
            ctx.ellipse(4, -4, 4, 2.5, 0.2, 0, Math.PI * 2);
            ctx.ellipse(4, 4, 4, 2.5, -0.2, 0, Math.PI * 2);
            ctx.fill();
            // Langue rouge qui vibre
            if (Math.sin(elapsed * 14) > 0) {
                ctx.strokeStyle = '#EF4444';
                ctx.lineWidth = 1.8;
                ctx.beginPath();
                ctx.moveTo(13, 0);
                ctx.lineTo(20, Math.sin(elapsed * 22) * 2.5);
                ctx.stroke();
            }
            ctx.restore();

            // Vrai personnage articulé 2.5D qui grimpe l'escalier vers la sortie !
            const heroX = w * (0.18 + heroProg * 0.66);
            const heroY = (h - 10) - heroProg * (h * 0.44);
            const pose = saved ? 'saved' : (caught ? 'drown' : (heroProg > 0.08 ? 'climb' : (d01 > 0.35 ? 'panic' : 'push')));
            if (window.DabaliRig && typeof window.DabaliRig.drawCharacter === 'function') {
                window.DabaliRig.drawCharacter(ctx, {
                    hero,
                    x: heroX,
                    y: heroY,
                    heightPx: Math.min(86, h * 0.70),
                    facing: 1,
                    t: elapsed,
                    pose
                });
            }

            for (let i = debris.length - 1; i >= 0; i--) {
                const d = debris[i];
                d.life -= dtSec;
                if (d.life <= 0) { debris.splice(i, 1); continue; }
                d.vy += 260 * dtSec;
                d.x += d.vx * dtSec;
                d.y += d.vy * dtSec;
                ctx.fillStyle = d.color;
                ctx.fillRect(d.x, d.y, d.r * 2, d.r * 2);
            }
        }

        return {
            resize,
            syncRemainingRatio() {},
            triggerImpactBurst,
            update,
            getFluidLevelNorm() { return 0; },
            destroy() { if (canvas.parentNode) canvas.remove(); }
        };
    }

    window.DabaliPhysicsDiorama = {
        createTrapScene,
        createVillageAmbient,
        createTripleChambersScene,
        createBalloonSpikeScene,
        createSerpentStairScene
    };
})();
