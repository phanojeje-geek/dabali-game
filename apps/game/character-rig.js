// ============================================================================
// DABALI GAME v9.0 — MOTEUR DE PERSONNAGES ARTICULÉS 2.5D À 60 FPS
// Remplace les sprites plats par de vrais personnages vivants (tête, yeux,
// bouche, joues gonflées sous l'eau, bras articulés, jambes animées) pour :
//   - Chef Koffi   ('chef')
//   - Mama Adjoua  ('mama')
//   - Petit Yao    ('yao')
//   - Livreur Moussa ('moussa')
//   - Apprentie Aya ('companion')
// États gérés en temps réel : idle, run, climb, push, panic, swim, drown, saved
// ============================================================================
(function () {
    'use strict';

    const PALETTES = {
        chef: {
            skin: '#8D5524', skinHi: '#B0723C', skinShadow: '#5C3312',
            shirt: '#F8FAFC', shirtShadow: '#CBD5E1',
            apron: '#EA580C', apronAccent: '#FACC15',
            pants: '#1E293B', shoes: '#451A03',
            hat: 'toque', hair: '#18181B', scale: 1.0
        },
        mama: {
            skin: '#7C471E', skinHi: '#A46432', skinShadow: '#4E2A0E',
            shirt: '#F59E0B', shirtShadow: '#B45309',
            apron: '#16A34A', apronAccent: '#FDE047',
            pants: '#7E22CE', shoes: '#3B0764',
            hat: 'headwrap', hair: '#18181B', scale: 0.96
        },
        yao: {
            skin: '#8F5727', skinHi: '#B57844', skinShadow: '#5D3514',
            shirt: '#EF4444', shirtShadow: '#B91C1C',
            apron: '#16A34A', apronAccent: '#FDE047',
            pants: '#15803D', shoes: '#1E293B',
            hat: 'cap', hair: '#18181B', scale: 0.80
        },
        moussa: {
            skin: '#6F3E18', skinHi: '#965A2B', skinShadow: '#45240B',
            shirt: '#0EA5E9', shirtShadow: '#0369A1',
            apron: '#F97316', apronAccent: '#FEF08A',
            pants: '#1E3A8A', shoes: '#111827',
            hat: 'helmet', hair: '#18181B', scale: 0.98
        },
        companion: {
            skin: '#945B2A', skinHi: '#BC7D47', skinShadow: '#5F3715',
            shirt: '#EC4899', shirtShadow: '#BE185D',
            apron: '#FACC15', apronAccent: '#FFFFFF',
            pants: '#334155', shoes: '#7C2D12',
            hat: 'bandana', hair: '#18181B', scale: 0.90
        }
    };

    function getPalette(heroId) {
        return PALETTES[heroId] || PALETTES.chef;
    }

    function safeRoundRect(ctx, x, y, w, h, r) {
        if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(x, y, w, h, r);
            return;
        }
        const rr = Math.min(r, w / 2, h / 2);
        ctx.moveTo(x + rr, y);
        ctx.lineTo(x + w - rr, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
        ctx.lineTo(x + w, y + h - rr);
        ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
        ctx.lineTo(x + rr, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
        ctx.lineTo(x, y + rr);
        ctx.quadraticCurveTo(x, y, x + rr, y);
        ctx.closePath();
    }

    function drawRoundedLimb(ctx, x1, y1, x2, y2, width, color, shadowColor) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineWidth = width + 1.6;
        ctx.strokeStyle = shadowColor;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
    }

    // Dessine un personnage 2.5D articulé sur n'importe quel contexte Canvas 2D
    // (x, y) = centre des pieds au sol, heightPx = hauteur totale souhaitée (~44 à 68 px)
    function drawCharacter(ctx, {
        hero = 'chef',
        x = 0,
        y = 0,
        heightPx = 56,
        facing = 1,
        t = 0,
        pose = 'idle',
        submerged01 = 0,
        airPct = 100,
        phase = 0
    } = {}) {
        // Priorité absolue : utiliser le VRAI modèle 3D WebGL (.glb) texturé & animé en Vertex Shader !
        if (window.DabaliGLB3D && typeof window.DabaliGLB3D.drawModelTo2D === 'function') {
            const drew3D = window.DabaliGLB3D.drawModelTo2D(ctx, {
                key: hero,
                x,
                y,
                heightPx: heightPx * 1.15,
                facing,
                t,
                pose,
                phase
            });
            if (drew3D) return;
        }

        const pal = getPalette(hero);
        const s = (heightPx / 64) * pal.scale;
        const time = t + phase;

        // Calcul cinématique des articulations selon l'état réel
        let bobY = 0;
        let torsoLean = 0;
        let headTilt = 0;
        let lLegA = 0, rLegA = 0;
        let lArmA = 0.25, rArmA = -0.25;
        let lElbowBend = 0.2, rElbowBend = -0.2;
        let squashX = 1, squashY = 1;
        let lookUp = 0;

        if (pose === 'run') {
            const cyc = time * 14;
            bobY = -Math.abs(Math.sin(cyc)) * 5;
            torsoLean = 0.18 + Math.sin(cyc * 2) * 0.04;
            headTilt = -0.06 + Math.sin(cyc) * 0.06;
            lLegA = Math.sin(cyc) * 0.72;
            rLegA = -Math.sin(cyc) * 0.72;
            lArmA = -Math.sin(cyc) * 0.85;
            rArmA = Math.sin(cyc) * 0.85;
            lElbowBend = -0.55;
            rElbowBend = -0.55;
            squashX = 1 + (0.5 - Math.abs(Math.sin(cyc))) * 0.1;
            squashY = 1 - (0.5 - Math.abs(Math.sin(cyc))) * 0.1;
        } else if (pose === 'climb') {
            const cyc = time * 12;
            bobY = -Math.abs(Math.sin(cyc)) * 4;
            torsoLean = 0.24;
            lLegA = Math.sin(cyc) * 0.65;
            rLegA = -Math.sin(cyc) * 0.65;
            lArmA = -1.6 + Math.sin(cyc) * 0.55;
            rArmA = -1.6 - Math.sin(cyc) * 0.55;
            lElbowBend = -0.6;
            rElbowBend = -0.6;
            lookUp = -1.5;
        } else if (pose === 'push') {
            const cyc = time * 10;
            bobY = Math.sin(cyc) * 1.4;
            torsoLean = 0.28 + Math.sin(cyc) * 0.06;
            lLegA = 0.35;
            rLegA = -0.35;
            lArmA = -1.2 + Math.sin(cyc) * 0.15;
            rArmA = -1.35 - Math.sin(cyc) * 0.15;
            lElbowBend = -0.2;
            rElbowBend = -0.2;
        } else if (pose === 'panic') {
            // Bras levés/qui tapent sur les parois, piétinement nerveux, regarde en haut
            const cyc = time * 15;
            bobY = -Math.abs(Math.sin(cyc * 0.8)) * 3.5;
            torsoLean = Math.sin(cyc * 0.5) * 0.1;
            headTilt = Math.sin(cyc * 0.9) * 0.16;
            lLegA = Math.sin(cyc) * 0.32;
            rLegA = -Math.sin(cyc) * 0.32;
            lArmA = -2.2 + Math.sin(cyc * 1.3) * 0.55;
            rArmA = -2.2 - Math.sin(cyc * 1.3) * 0.55;
            lElbowBend = -0.7;
            rElbowBend = 0.7;
            lookUp = -1.8;
        } else if (pose === 'swim' || pose === 'drown') {
            // Nage / se débat dans l'eau montante, tête relevée pour respirer
            const spd = pose === 'drown' ? 18 : 11;
            const cyc = time * spd;
            bobY = Math.sin(cyc * 0.6) * 3.2 - (pose === 'swim' ? 2 : 0);
            torsoLean = Math.sin(cyc * 0.5) * 0.12;
            headTilt = Math.sin(cyc * 0.7) * 0.14;
            lLegA = Math.sin(cyc) * 0.45;
            rLegA = -Math.sin(cyc) * 0.45;
            lArmA = -2.0 + Math.sin(cyc) * 0.75;
            rArmA = -2.0 + Math.cos(cyc) * 0.75;
            lElbowBend = -0.5;
            rElbowBend = 0.5;
            lookUp = -2.2;
        } else if (pose === 'saved') {
            // Sauts de joie, bras en V !
            const cyc = time * 10;
            bobY = -Math.abs(Math.sin(cyc)) * 9;
            headTilt = Math.sin(cyc * 0.5) * 0.08;
            lLegA = Math.sin(cyc) * 0.25;
            rLegA = -Math.sin(cyc) * 0.25;
            lArmA = -2.55 + Math.sin(cyc * 2) * 0.2;
            rArmA = -2.55 - Math.sin(cyc * 2) * 0.2;
            lElbowBend = -0.25;
            rElbowBend = 0.25;
            squashX = 1 - Math.abs(Math.sin(cyc)) * 0.08;
            squashY = 1 + Math.abs(Math.sin(cyc)) * 0.1;
        } else {
            // Idle vivant (respiration, léger balancement des bras, clignement d'yeux)
            const cyc = time * 3.8;
            bobY = Math.sin(cyc) * 1.2;
            torsoLean = Math.sin(cyc * 0.5) * 0.04;
            headTilt = Math.sin(cyc * 0.65) * 0.06;
            lArmA = 0.35 + Math.sin(cyc) * 0.12;
            rArmA = -0.35 - Math.sin(cyc) * 0.12;
            squashX = 1 + Math.sin(cyc) * 0.025;
            squashY = 1 - Math.sin(cyc) * 0.025;
        }

        ctx.save();
        ctx.translate(x, y);

        // 1. Ombre au sol dynamique (rétrécit quand le personnage saute)
        if (submerged01 < 0.4) {
            const shScale = Math.max(0.45, 1 + bobY * 0.035);
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
            ctx.beginPath();
            ctx.ellipse(0, 1 * s, 13 * s * shScale, 3.6 * s * shScale, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // Application miroir direction + squash & stretch
        ctx.scale(facing * squashX * s, squashY * s);
        ctx.translate(0, bobY);

        // Coordonnées anatomiques locales (pieds = y:0, hanches = y:-22, épaules = y:-39, tête = y:-50)
        const hipY = -21;
        const shY = -38;

        // 2. Bras arrière (gauche)
        const lShX = -6, lShY = shY;
        const lElX = lShX + Math.sin(lArmA) * 9;
        const lElY = lShY + Math.cos(lArmA) * 9;
        const lHaX = lElX + Math.sin(lArmA + lElbowBend) * 8.5;
        const lHaY = lElY + Math.cos(lArmA + lElbowBend) * 8.5;
        drawRoundedLimb(ctx, lShX, lShY, lElX, lElY, 5.2, pal.shirtShadow, '#0F172A');
        drawRoundedLimb(ctx, lElX, lElY, lHaX, lHaY, 4.4, pal.skinShadow, '#291507');
        ctx.fillStyle = pal.skin;
        ctx.beginPath();
        ctx.arc(lHaX, lHaY, 2.8, 0, Math.PI * 2);
        ctx.fill();

        // 3. Jambes (arrière puis avant)
        const drawLeg = (hipX, ang, color, shoeColor) => {
            const kneeX = hipX + Math.sin(ang) * 10;
            const kneeY = hipY + Math.cos(ang) * 10;
            const footX = kneeX + Math.sin(ang * 0.55) * 10.5;
            const footY = kneeY + Math.cos(ang * 0.55) * 10.5;
            drawRoundedLimb(ctx, hipX, hipY, kneeX, kneeY, 6.2, color, '#0F172A');
            drawRoundedLimb(ctx, kneeX, kneeY, footX, footY, 5.4, color, '#0F172A');
            // Chaussure 3D
            ctx.fillStyle = shoeColor;
            ctx.beginPath();
            ctx.ellipse(footX + 2.2, footY + 1, 5.0, 2.8, 0, 0, Math.PI * 2);
            ctx.fill();
        };
        drawLeg(-4.2, lLegA, pal.pants, pal.shoes);
        drawLeg(4.2, rLegA, pal.pants, pal.shoes);

        // 4. Torse + Tablier / Salopette avec volume 3D
        ctx.save();
        ctx.translate(0, hipY);
        ctx.rotate(torsoLean);
        // Chemise
        const torsoGrad = ctx.createLinearGradient(-10, -20, 10, 0);
        torsoGrad.addColorStop(0, pal.shirt);
        torsoGrad.addColorStop(1, pal.shirtShadow);
        ctx.fillStyle = torsoGrad;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        safeRoundRect(ctx, -9.5, -20, 19, 21, 7);
        ctx.fill();
        ctx.stroke();

        // Tablier / Pagne / Gilet
        ctx.fillStyle = pal.apron;
        ctx.beginPath();
        safeRoundRect(ctx, -7.5, -14, 15, 16, 4);
        ctx.fill();
        // Bande dorée / wax
        ctx.fillStyle = pal.apronAccent;
        ctx.fillRect(-7.5, -5.5, 15, 2.8);

        // 5. Tête expressive articulée
        ctx.save();
        ctx.translate(0, -26);
        ctx.rotate(headTilt);

        // Cou
        ctx.fillStyle = pal.skinShadow;
        ctx.fillRect(-3.2, 2, 6.4, 5);

        // Visage 3D
        const headGrad = ctx.createRadialGradient(-3, -6, 2, 0, -3, 13);
        headGrad.addColorStop(0, pal.skinHi);
        headGrad.addColorStop(0.65, pal.skin);
        headGrad.addColorStop(1, pal.skinShadow);
        ctx.fillStyle = headGrad;
        ctx.beginPath();
        ctx.arc(0, -4, 11.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(24, 12, 4, 0.55)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Oreille
        ctx.fillStyle = pal.skin;
        ctx.beginPath();
        ctx.arc(-10.5, -3.5, 2.4, 0, Math.PI * 2);
        ctx.fill();

        // Yeux (clignement naturel + écarquillement en panique/noyade)
        const blink = (pose === 'idle' || pose === 'run') && ((time * 0.9) % 3.6 > 3.45);
        const wideEyes = pose === 'panic' || pose === 'drown' || pose === 'swim';
        const eyeY = -5 + lookUp * 0.45;
        const eyeR = wideEyes ? 2.6 : 2.1;
        [-3.2, 4.2].forEach(ex => {
            if (blink) {
                ctx.strokeStyle = '#18181B';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(ex - 2, eyeY);
                ctx.lineTo(ex + 2, eyeY);
                ctx.stroke();
            } else {
                ctx.fillStyle = '#FFFFFF';
                ctx.beginPath();
                ctx.ellipse(ex, eyeY, eyeR, eyeR * (wideEyes ? 1.15 : 1), 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#0F172A';
                ctx.beginPath();
                ctx.arc(ex + 0.7, eyeY + lookUp * 0.25, wideEyes ? 1.1 : 1.25, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#FFFFFF';
                ctx.beginPath();
                ctx.arc(ex + 1.1, eyeY - 0.6, 0.5, 0, Math.PI * 2);
                ctx.fill();
            }
        });

        // Sourcils expressifs
        ctx.strokeStyle = pal.hair;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        if (wideEyes) {
            ctx.beginPath();
            ctx.moveTo(-5.5, eyeY - 3.2); ctx.lineTo(-1.2, eyeY - 4.4);
            ctx.moveTo(2.0, eyeY - 4.4); ctx.lineTo(6.4, eyeY - 3.2);
            ctx.stroke();
        } else {
            ctx.beginPath();
            ctx.moveTo(-5.4, eyeY - 3.4); ctx.lineTo(-1.2, eyeY - 3.6);
            ctx.moveTo(2.0, eyeY - 3.6); ctx.lineTo(6.4, eyeY - 3.4);
            ctx.stroke();
        }

        // Bouche expressive (sourire, cri de panique, ou joues gonflées en apnée sous l'eau !)
        if (submerged01 > 0.72 || airPct < 80) {
            // Joues gonflées en apnée !
            ctx.fillStyle = 'rgba(248, 113, 113, 0.45)';
            ctx.beginPath();
            ctx.arc(-4.5, 0.2, 2.7, 0, Math.PI * 2);
            ctx.arc(5.5, 0.2, 2.7, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#3B1806';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(-1.5, 0.6);
            ctx.lineTo(2.5, 0.6);
            ctx.stroke();
        } else if (pose === 'panic' || pose === 'drown') {
            ctx.fillStyle = '#7F1D1D';
            ctx.beginPath();
            ctx.ellipse(0.6, 0.8, 3.0, 3.4, 0, 0, Math.PI * 2);
            ctx.fill();
        } else if (pose === 'saved') {
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(0.6, -0.2, 3.8, 0.1, Math.PI - 0.1);
            ctx.fill();
        } else {
            ctx.strokeStyle = '#3B1806';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(0.6, -0.5, 3.2, 0.25, Math.PI - 0.25);
            ctx.stroke();
        }

        // 6. Coiffure / Accessoire signature de chaque personnage ivoirien !
        if (pal.hat === 'toque') {
            // Toque blanche de Chef Koffi
            ctx.fillStyle = '#FFFFFF';
            ctx.strokeStyle = '#94A3B8';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(-5, -15, 5.2, 0, Math.PI * 2);
            ctx.arc(0, -17, 6.2, 0, Math.PI * 2);
            ctx.arc(5.5, -15, 5.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillRect(-8.5, -15, 17, 5);
            ctx.strokeRect(-8.5, -13, 17, 3);
        } else if (pal.hat === 'headwrap') {
            // Foulard Wax coloré de Mama Adjoua
            ctx.fillStyle = '#DC2626';
            ctx.beginPath();
            ctx.ellipse(0, -13.5, 11.8, 5.6, -0.08, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FACC15';
            ctx.beginPath();
            ctx.ellipse(4.5, -16.5, 5.5, 3.8, 0.3, 0, Math.PI * 2);
            ctx.fill();
        } else if (pal.hat === 'cap') {
            // Casquette dynamique de Petit Yao
            ctx.fillStyle = '#EF4444';
            ctx.beginPath();
            ctx.arc(0, -10.5, 10.6, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = '#FACC15';
            ctx.beginPath();
            ctx.ellipse(6.5, -10.5, 7.5, 2.2, 0.08, 0, Math.PI * 2);
            ctx.fill();
        } else if (pal.hat === 'helmet') {
            // Casque de Livreur Moussa
            ctx.fillStyle = '#F97316';
            ctx.beginPath();
            ctx.arc(0, -9.5, 11.8, Math.PI * 0.95, Math.PI * 0.05);
            ctx.fill();
            ctx.fillStyle = '#38BDF8';
            ctx.beginPath();
            safeRoundRect(ctx, 1, -12, 9.5, 4.5, 2);
            ctx.fill();
        } else if (pal.hat === 'bandana') {
            // Bandana & chignon d'Apprentie Aya
            ctx.fillStyle = '#18181B';
            ctx.beginPath();
            ctx.arc(-5, -15, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#EC4899';
            ctx.beginPath();
            safeRoundRect(ctx, -10.5, -14.5, 21, 4.6, 2.5);
            ctx.fill();
        }
        ctx.restore(); // fin tête
        ctx.restore(); // fin torse

        // 7. Bras avant (droit)
        const rShX = 6, rShY = shY;
        const rElX = rShX + Math.sin(rArmA) * 9;
        const rElY = rShY + Math.cos(rArmA) * 9;
        const rHaX = rElX + Math.sin(rArmA + rElbowBend) * 8.5;
        const rHaY = rElY + Math.cos(rArmA + rElbowBend) * 8.5;
        drawRoundedLimb(ctx, rShX, rShY, rElX, rElY, 5.4, pal.shirt, '#0F172A');
        drawRoundedLimb(ctx, rElX, rElY, rHaX, rHaY, 4.6, pal.skin, '#291507');
        ctx.fillStyle = pal.skinHi;
        ctx.beginPath();
        ctx.arc(rHaX, rHaY, 3.0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    // Crée un acteur DOM autonome contenant un <canvas> 60 FPS pour remplacer les sprites plats dans TOUT le jeu !
    function createDomRig(containerEl, hero = 'chef', opts = {}) {
        if (!containerEl) return null;
        const canvas = document.createElement('canvas');
        canvas.className = 'rig-character-canvas';
        const w = opts.width || 64;
        const h = opts.height || 74;
        const dpr = (document.body && document.body.classList.contains('eco-gpu-mode')) ? 1 : Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        containerEl.appendChild(canvas);

        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        return {
            canvas,
            hero,
            render({ t = 0, pose = 'idle', facing = 1, submerged01 = 0, airPct = 100, phase = 0 } = {}) {
                ctx.clearRect(0, 0, w, h);
                drawCharacter(ctx, {
                    hero,
                    x: w * 0.5,
                    y: h * 0.90,
                    heightPx: h * 0.78,
                    facing,
                    t,
                    pose,
                    submerged01,
                    airPct,
                    phase
                });
            },
            destroy() {
                if (canvas.parentNode) canvas.remove();
            }
        };
    }

    window.DabaliRig = {
        drawCharacter,
        createDomRig,
        getPalette
    };
})();
