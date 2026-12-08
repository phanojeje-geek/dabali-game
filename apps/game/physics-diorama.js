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

    window.DabaliPhysicsDiorama = {
        createTrapScene,
        createVillageAmbient
    };
})();
