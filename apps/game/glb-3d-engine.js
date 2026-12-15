// ============================================================================
// DABALI GAME v11.0 — MOTEUR 3D WEBGL NATIF glTF 2.0 + ANIMATION VERTEX SHADER
// - 100 % Pur JS / WebGL (0 dépendance externe, 100 % hors-ligne PWA & APK)
// - 1 seul contexte WebGL partagé -> dessine de VRAIS modèles .glb 3D texturés
//   directement sur n'importe quel <canvas 2D> à 60 FPS !
// - Déformation squelettique 3D temps réel dans le Vertex Shader :
//   * Humains en A-pose (Chef Koffi, Mama Adjoua, Petit Yao, Moussa, Aya) :
//     bras articulés aux épaules, jambes aux hanches, tête expressive, respiration
//   * Créatures 3D (Araignée, Python, Crocodile, Crabe, Guêpe, Sorcier) :
//     ondulation organique, pattes/ailes animées, éclairage 3D studio + rim light
// ============================================================================
(function () {
    'use strict';

    const MODEL_PATHS = {
        chef: 'assets/models/chef_koffi.glb',
        mama: 'assets/models/mama_adjoua.glb',
        yao: 'assets/models/petit_yao.glb',
        moussa: 'assets/models/livreur_moussa.glb',
        companion: 'assets/models/apprentie_aya.glb',
        spider: 'assets/models/spider_3d.glb',
        snake: 'assets/models/snake_3d.glb',
        crocodile: 'assets/models/crocodile_3d.glb',
        crab: 'assets/models/crab_3d.glb',
        wasp: 'assets/models/wasp_3d.glb',
        sorcerer: 'assets/models/sorcerer_3d.glb'
    };

    const CREATURE_KEYS = new Set(['spider', 'snake', 'crocodile', 'crab', 'wasp']);

    const VS_SRC = `
        attribute vec3 aPos;
        attribute vec3 aNorm;
        attribute vec2 aUv;

        uniform float uTime;
        uniform float uPose;       // 0=idle, 1=run, 2=climb, 3=push, 4=panic, 5=swim, 6=drown, 7=saved
        uniform float uIsCreature; // 0.0 = humain A-pose, 1.0 = creature
        uniform float uYaw;
        uniform float uPitch;
        uniform float uScale;

        varying vec2 vUv;
        varying vec3 vNorm;
        varying vec3 vPos;

        mat2 rot2(float a) {
            float c = cos(a), s = sin(a);
            return mat2(c, -s, s, c);
        }

        void main() {
            vec3 p = aPos;
            vec3 n = aNorm;
            float t = uTime;

            if (uIsCreature < 0.5) {
                // --- ANIMATION SQUELETTIQUE 3D FLUIDE ET ANATOMIQUE (ZÉRO DÉCHIRURE !) ---
                float armMaskL = smoothstep(-0.14, -0.36, p.x) * smoothstep(-0.24, 0.08, p.y) * smoothstep(0.48, 0.24, p.y);
                float armMaskR = smoothstep(0.14, 0.36, p.x) * smoothstep(-0.24, 0.08, p.y) * smoothstep(0.48, 0.24, p.y);
                float legMaskL = smoothstep(0.03, -0.09, p.x) * smoothstep(-0.10, -0.36, p.y);
                float legMaskR = smoothstep(-0.03, 0.09, p.x) * smoothstep(-0.10, -0.36, p.y);
                float headMask = smoothstep(0.32, 0.50, p.y);

                float armAngL = 0.0, armAngR = 0.0;
                float armRaiseL = 0.0, armRaiseR = 0.0;
                float legAngL = 0.0, legAngR = 0.0;
                float headTurn = 0.0, headNod = 0.0;
                float torsoTwist = 0.0;
                float bob = 0.0, lean = 0.0;
                float swayZ = 0.0;

                if (uPose > 0.5 && uPose < 1.5) {
                    // RUN : course humaine fluide sans étirer les épaules
                    float cyc = t * 12.0;
                    bob = abs(sin(cyc)) * 0.10;
                    lean = 0.15;
                    torsoTwist = sin(cyc) * 0.22;
                    swayZ = sin(cyc) * 0.06;
                    legAngL = sin(cyc) * 0.52;
                    legAngR = -sin(cyc) * 0.52;
                    armAngL = -sin(cyc) * 0.58;
                    armAngR = sin(cyc) * 0.58;
                    armRaiseL = -0.18;
                    armRaiseR = -0.18;
                    headTurn = sin(cyc) * 0.14;
                    headNod = sin(cyc * 2.0) * 0.06;
                } else if (uPose >= 1.5 && uPose < 2.5) {
                    // CLIMB
                    float cyc = t * 11.0;
                    bob = abs(sin(cyc)) * 0.08;
                    lean = 0.16;
                    torsoTwist = sin(cyc) * 0.18;
                    legAngL = sin(cyc) * 0.48;
                    legAngR = -sin(cyc) * 0.48;
                    armRaiseL = 0.34 + sin(cyc) * 0.22;
                    armRaiseR = 0.34 - sin(cyc) * 0.22;
                    headNod = -0.14;
                } else if (uPose >= 2.5 && uPose < 3.5) {
                    // PUSH : pousse l'obstacle & jette un œil derrière lui vers le prédateur
                    float cyc = t * 9.0;
                    bob = abs(sin(cyc)) * 0.04;
                    lean = 0.18 + sin(cyc) * 0.07;
                    legAngL = 0.24 + sin(cyc) * 0.14;
                    legAngR = -0.24 - sin(cyc) * 0.14;
                    armAngL = 0.52 + sin(cyc) * 0.18;
                    armAngR = 0.52 - sin(cyc) * 0.18;
                    headTurn = sin(t * 2.4) * 0.42;
                } else if (uPose >= 3.5 && uPose < 4.5) {
                    // PANIC : agitation vive mais géométrie 100% solide
                    float cyc = t * 13.5;
                    bob = abs(sin(cyc * 0.8)) * 0.08;
                    torsoTwist = sin(cyc * 0.7) * 0.22;
                    swayZ = sin(cyc) * 0.08;
                    armRaiseL = 0.38 + sin(cyc * 1.2) * 0.24;
                    armRaiseR = 0.38 - sin(cyc * 1.2) * 0.24;
                    armAngL = sin(cyc) * 0.35;
                    armAngR = -sin(cyc) * 0.35;
                    legAngL = sin(cyc) * 0.32;
                    legAngR = -sin(cyc) * 0.32;
                    headTurn = sin(cyc * 0.7) * 0.36;
                    headNod = -0.12;
                } else if (uPose >= 4.5 && uPose < 6.5) {
                    // SWIM / DROWN : nage & battements propres dans l'eau montante
                    float spd = (uPose >= 5.5) ? 14.5 : 10.5;
                    float cyc = t * spd;
                    bob = sin(cyc * 0.65) * 0.08;
                    torsoTwist = sin(cyc * 0.6) * 0.22;
                    swayZ = sin(cyc * 0.8) * 0.08;
                    armRaiseL = 0.34 + sin(cyc) * 0.26;
                    armRaiseR = 0.34 + cos(cyc) * 0.26;
                    armAngL = sin(cyc) * 0.40;
                    armAngR = cos(cyc) * 0.40;
                    legAngL = sin(cyc) * 0.38;
                    legAngR = -sin(cyc) * 0.38;
                    headNod = -0.18;
                    headTurn = sin(cyc * 0.5) * 0.28;
                } else if (uPose >= 6.5) {
                    // SAVED : sauts de joie !
                    float cyc = t * 9.5;
                    bob = abs(sin(cyc)) * 0.19;
                    armRaiseL = 0.44 + sin(cyc * 2.0) * 0.14;
                    armRaiseR = 0.44 - sin(cyc * 2.0) * 0.14;
                    legAngL = sin(cyc) * 0.22;
                    legAngR = -sin(cyc) * 0.22;
                    headTurn = sin(cyc * 0.6) * 0.22;
                } else {
                    // IDLE vivant : respiration douce + léger balancement
                    float cyc = t * 3.8;
                    bob = abs(sin(cyc)) * 0.025;
                    torsoTwist = sin(cyc * 0.5) * 0.08;
                    armRaiseL = -0.14 + sin(cyc) * 0.09;
                    armRaiseR = -0.14 - sin(cyc) * 0.09;
                    legAngL = sin(cyc * 0.5) * 0.08;
                    legAngR = -sin(cyc * 0.5) * 0.08;
                    headTurn = sin(cyc * 0.6) * 0.24;
                }

                // Torsion & balancement organique du buste
                float upperMask = smoothstep(-0.18, 0.25, p.y);
                p.xz = rot2(torsoTwist * upperMask) * p.xz;
                p.xy = rot2(swayZ * upperMask) * p.xy;

                // Pivot épaule gauche (-0.22, 0.30)
                if (armMaskL > 0.001) {
                    vec3 sh = vec3(-0.22, 0.30, 0.0);
                    vec3 d = p - sh;
                    d.xy = rot2(-armRaiseL * armMaskL) * d.xy;
                    d.yz = rot2(armAngL * armMaskL) * d.yz;
                    p = sh + d;
                }
                // Pivot épaule droite (+0.22, 0.30)
                if (armMaskR > 0.001) {
                    vec3 sh = vec3(0.22, 0.30, 0.0);
                    vec3 d = p - sh;
                    d.xy = rot2(armRaiseR * armMaskR) * d.xy;
                    d.yz = rot2(armAngR * armMaskR) * d.yz;
                    p = sh + d;
                }
                // Pivot hanche gauche (-0.11, -0.18)
                if (legMaskL > 0.001) {
                    vec3 hp = vec3(-0.11, -0.18, 0.0);
                    vec3 d = p - hp;
                    d.yz = rot2(legAngL * legMaskL) * d.yz;
                    p = hp + d;
                }
                // Pivot hanche droite (+0.11, -0.18)
                if (legMaskR > 0.001) {
                    vec3 hp = vec3(0.11, -0.18, 0.0);
                    vec3 d = p - hp;
                    d.yz = rot2(legAngR * legMaskR) * d.yz;
                    p = hp + d;
                }
                // Pivot tête (0.0, 0.42)
                if (headMask > 0.001) {
                    vec3 hd = vec3(0.0, 0.42, 0.0);
                    vec3 d = p - hd;
                    d.xz = rot2(headTurn * headMask) * d.xz;
                    d.yz = rot2(headNod * headMask) * d.yz;
                    p = hd + d;
                }

                p.yz = rot2(lean) * p.yz;
                p.y += bob;
            } else {
                // --- ANIMATION 3D FLUIDE ET SOLIDE DES CRÉATURES ---
                float cyc = t * 11.0;
                float edge = smoothstep(0.15, 0.55, abs(p.x));
                p.y += sin(cyc + p.x * 5.0) * 0.075 * edge;
                p.z += cos(cyc + p.x * 4.5) * 0.045 * edge;
                p.xy = rot2(sin(cyc * 0.5) * 0.07) * p.xy;
                p.y += abs(sin(cyc * 0.6)) * 0.05;
            }

            // Orientation caméra 3D (Yaw + Pitch)
            p.xz = rot2(uYaw) * p.xz;
            n.xz = rot2(uYaw) * n.xz;
            p.yz = rot2(uPitch) * p.yz;
            n.yz = rot2(uPitch) * n.yz;

            // Projection perspective pleine taille avec PIEDS ANCRÉS EN BAS (zéro flottement !)
            vec3 viewPos = p * uScale;
            float zDist = 3.2 - viewPos.z;
            float persp = 2.65 / max(1.0, zDist);
            // Décalage vertical pour que y=-1.0 (semelles) tombe exactement en bas du canvas (-0.94)
            float screenY = (viewPos.y * persp) - 0.06;
            gl_Position = vec4(viewPos.x * persp, screenY, -viewPos.z * 0.25, 1.0);

            vUv = aUv;
            vNorm = normalize(n);
            vPos = viewPos;
        }
    `;

    const FS_SRC = `
        precision mediump float;
        uniform sampler2D uTex;
        varying vec2 vUv;
        varying vec3 vNorm;
        varying vec3 vPos;

        void main() {
            vec3 baseCol = texture2D(uTex, vUv).rgb;
            // Boost léger de saturation Pixar pour éviter tout aspect terne/délavé
            float luma = dot(baseCol, vec3(0.299, 0.587, 0.114));
            baseCol = mix(vec3(luma), baseCol, 1.18);
            vec3 N = normalize(vNorm);
            vec3 L1 = normalize(vec3(0.40, 0.72, 0.88));
            vec3 L2 = normalize(vec3(-0.55, 0.25, 0.45));
            float diff1 = max(dot(N, L1), 0.0);
            float diff2 = max(dot(N, L2), 0.0) * 0.28;
            float rim = pow(1.0 - max(dot(N, vec3(0.0, 0.0, 1.0)), 0.0), 2.6) * 0.10;
            float light = 0.44 + diff1 * 0.64 + diff2;
            vec3 finalCol = baseCol * light + vec3(1.0, 0.92, 0.75) * rim;
            gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
        }
    `;

    let glCanvas = null;
    let gl = null;
    let prog = null;
    let locs = null;
    const modelCache = new Map(); // key -> { status: 'loading'|'ready'|'error', posBuf, normBuf, uvBuf, idxBuf, idxCount, idxType, tex, normScale, centerY }

    function initWebGL() {
        if (gl) return true;
        if (typeof document === 'undefined') return false;
        try {
            glCanvas = document.createElement('canvas');
            glCanvas.width = 200;
            glCanvas.height = 220;
            gl = glCanvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
            if (!gl) return false;

            const compile = (type, src) => {
                const s = gl.createShader(type);
                gl.shaderSource(s, src);
                gl.compileShader(s);
                if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
                    console.warn('[Dabali3D] Shader error:', gl.getShaderInfoLog(s));
                    return null;
                }
                return s;
            };
            const vs = compile(gl.VERTEX_SHADER, VS_SRC);
            const fs = compile(gl.FRAGMENT_SHADER, FS_SRC);
            if (!vs || !fs) { gl = null; return false; }

            prog = gl.createProgram();
            gl.attachShader(prog, vs);
            gl.attachShader(prog, fs);
            gl.linkProgram(prog);
            if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return false; }

            locs = {
                aPos: gl.getAttribLocation(prog, 'aPos'),
                aNorm: gl.getAttribLocation(prog, 'aNorm'),
                aUv: gl.getAttribLocation(prog, 'aUv'),
                uTime: gl.getUniformLocation(prog, 'uTime'),
                uPose: gl.getUniformLocation(prog, 'uPose'),
                uIsCreature: gl.getUniformLocation(prog, 'uIsCreature'),
                uYaw: gl.getUniformLocation(prog, 'uYaw'),
                uPitch: gl.getUniformLocation(prog, 'uPitch'),
                uScale: gl.getUniformLocation(prog, 'uScale'),
                uTex: gl.getUniformLocation(prog, 'uTex')
            };

            gl.getExtension('OES_element_index_uint');
            gl.enable(gl.DEPTH_TEST);
            gl.enable(gl.CULL_FACE);
            gl.cullFace(gl.BACK);
            gl.clearColor(0, 0, 0, 0);
            return true;
        } catch (err) {
            console.warn('[Dabali3D] WebGL init failed:', err);
            gl = null;
            return false;
        }
    }

    function parseGlbBuffer(arrayBuf) {
        const dv = new DataView(arrayBuf);
        if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('Invalid GLB header');
        const jsonLen = dv.getUint32(12, true);
        const jsonStr = new TextDecoder('utf-8').decode(new Uint8Array(arrayBuf, 20, jsonLen));
        const gltf = JSON.parse(jsonStr);
        const binStart = 20 + jsonLen + 8;

        const prim = gltf.meshes[0].primitives[0];
        const readAcc = (accIdx) => {
            const acc = gltf.accessors[accIdx];
            const bv = gltf.bufferViews[acc.bufferView];
            const byteOff = binStart + (bv.byteOffset || 0) + (acc.byteOffset || 0);
            const comps = acc.type === 'VEC3' ? 3 : (acc.type === 'VEC2' ? 2 : 1);
            const len = acc.count * comps;
            if (acc.componentType === 5126) return { data: new Float32Array(arrayBuf, byteOff, len), acc };
            if (acc.componentType === 5123) return { data: new Uint16Array(arrayBuf, byteOff, len), acc };
            return { data: new Uint32Array(arrayBuf, byteOff, len), acc };
        };

        const pos = readAcc(prim.attributes.POSITION);
        const norm = readAcc(prim.attributes.NORMAL);
        const uv = readAcc(prim.attributes.TEXCOORD_0);
        const idx = readAcc(prim.indices);

        // Normaliser la taille du modèle sur [-0.95 .. +0.95] en Y
        const min = pos.acc.min || [-0.5, -1, -0.3];
        const max = pos.acc.max || [0.5, 1, 0.3];
        const span = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2], 0.01);
        const normScale = 1.85 / span;

        // Image embarquée (JPEG/PNG)
        let imgBlob = null;
        if (gltf.images && gltf.images[0] && gltf.images[0].bufferView !== undefined) {
            const ibv = gltf.bufferViews[gltf.images[0].bufferView];
            const iOff = binStart + (ibv.byteOffset || 0);
            const bytes = new Uint8Array(arrayBuf, iOff, ibv.byteLength);
            imgBlob = new Blob([bytes], { type: gltf.images[0].mimeType || 'image/jpeg' });
        }

        return { pos: pos.data, norm: norm.data, uv: uv.data, idx: idx.data, idxType: idx.acc.componentType, normScale, imgBlob };
    }

    function requestModel(key) {
        if (!MODEL_PATHS[key]) return null;
        const existing = modelCache.get(key);
        if (existing) return existing.status === 'ready' ? existing : null;
        if (!initWebGL()) return null;

        const entry = { status: 'loading' };
        modelCache.set(key, entry);

        fetch(MODEL_PATHS[key])
            .then(r => {
                if (!r.ok) throw new Error(`HTTP ${r.status}`);
                return r.arrayBuffer();
            })
            .then(buf => {
                const parsed = parseGlbBuffer(buf);
                const mkBuf = (target, data) => {
                    const b = gl.createBuffer();
                    gl.bindBuffer(target, b);
                    gl.bufferData(target, data, gl.STATIC_DRAW);
                    return b;
                };
                entry.posBuf = mkBuf(gl.ARRAY_BUFFER, parsed.pos);
                entry.normBuf = mkBuf(gl.ARRAY_BUFFER, parsed.norm);
                entry.uvBuf = mkBuf(gl.ARRAY_BUFFER, parsed.uv);
                entry.idxBuf = mkBuf(gl.ELEMENT_ARRAY_BUFFER, parsed.idx);
                entry.idxCount = parsed.idx.length;
                entry.idxType = parsed.idxType === 5123 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT;
                entry.normScale = parsed.normScale;

                const tex = gl.createTexture();
                gl.bindTexture(gl.TEXTURE_2D, tex);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([220, 180, 140, 255]));
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                entry.tex = tex;

                if (parsed.imgBlob && typeof Image !== 'undefined' && typeof URL !== 'undefined') {
                    const url = URL.createObjectURL(parsed.imgBlob);
                    const img = new Image();
                    img.onload = () => {
                        gl.bindTexture(gl.TEXTURE_2D, tex);
                        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
                        URL.revokeObjectURL(url);
                        entry.status = 'ready';
                    };
                    img.onerror = () => { URL.revokeObjectURL(url); entry.status = 'ready'; };
                    img.src = url;
                } else {
                    entry.status = 'ready';
                }
            })
            .catch(() => {
                entry.status = 'error';
            });

        return null;
    }

    function poseToFloat(pose) {
        switch (pose) {
            case 'run': return 1;
            case 'climb': return 2;
            case 'push': return 3;
            case 'panic': return 4;
            case 'swim': return 5;
            case 'drown': return 6;
            case 'saved': return 7;
            default: return 0;
        }
    }

    // Rend un modèle 3D .glb animé directement sur un contexte Canvas 2D (x, y = centre pieds, heightPx = taille) !
    // Retourne true si le vrai modèle 3D a été dessiné, false sinon (permet fallback transparent sur DabaliRig 2.5D).
    function drawModelTo2D(ctx2d, {
        key = 'chef',
        x = 0,
        y = 0,
        heightPx = 64,
        facing = 1,
        t = 0,
        pose = 'idle',
        phase = 0
    } = {}) {
        const model = requestModel(key);
        if (!model || !gl || !prog || !glCanvas) return false;

        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(prog);

        const bindAttr = (buf, loc, size) => {
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
        };
        bindAttr(model.posBuf, locs.aPos, 3);
        bindAttr(model.normBuf, locs.aNorm, 3);
        bindAttr(model.uvBuf, locs.aUv, 2);

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, model.idxBuf);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, model.tex);
        gl.uniform1i(locs.uTex, 0);

        const isCr = CREATURE_KEYS.has(key);
        const baseYaw = (pose === 'run' || pose === 'climb' || pose === 'push')
            ? (facing > 0 ? 0.68 : -0.68)
            : (facing > 0 ? 0.16 : -0.16);
        const idleTurn = Math.sin((t + phase) * 2.1) * 0.16;

        gl.uniform1f(locs.uTime, t + phase);
        gl.uniform1f(locs.uPose, poseToFloat(pose));
        gl.uniform1f(locs.uIsCreature, isCr ? 1.0 : 0.0);
        gl.uniform1f(locs.uYaw, baseYaw + idleTurn);
        gl.uniform1f(locs.uPitch, 0.05);
        // Pleine taille HD (~1.95x plus grand qu'avant !) pour des personnages bien visibles !
        gl.uniform1f(locs.uScale, model.normScale * (isCr ? 0.96 : 0.92));

        gl.drawElements(gl.TRIANGLES, model.idxCount, model.idxType, 0);

        // Ancrage exact des pieds sur y (zéro flottement !)
        const drawH = heightPx * 1.06;
        const drawW = drawH * (glCanvas.width / glCanvas.height);
        ctx2d.save();
        ctx2d.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx2d.beginPath();
        ctx2d.ellipse(x, y - 1, drawW * 0.26, 4.2, 0, 0, Math.PI * 2);
        ctx2d.fill();
        ctx2d.drawImage(glCanvas, x - drawW * 0.5, y - drawH * 0.97, drawW, drawH);
        ctx2d.restore();
        return true;
    }

    function preloadKeys(keys = []) {
        keys.forEach(k => requestModel(k));
    }

    window.DabaliGLB3D = {
        MODEL_PATHS,
        preloadKeys,
        drawModelTo2D,
        isSupported: () => initWebGL()
    };
})();
