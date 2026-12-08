// Dabali Game v3 — Moteur VFX 3D/HD Canvas 2D (60 FPS, bulles qui éclatent, shockwaves, lasers, éclairs)
(() => {
  const INGREDIENT_COLORS = {
    attieke: ['#fff6cc', '#ffd700', '#f59e0b'],
    poisson: ['#7dd3fc', '#0ea5e9', '#38bdf8'],
    piment: ['#ff6b6b', '#ff1744', '#ff9e00'],
    oignon: ['#f0abfc', '#c026d3', '#e879f9'],
    tomate: ['#ff8a65', '#ff3d00', '#ff5252'],
    alloco: ['#fde047', '#f59e0b', '#fb923c'],
    maggi: ['#fef08a', '#eab308', '#ff6d00'],
    huile: ['#6ee7b7', '#10b981', '#34d399'],
    color_bomb: ['#ffd700', '#ff4d6d', '#38bdf8', '#00e676', '#c084fc'],
    joker: ['#00ffff', '#ffd700', '#ffffff'],
    default: ['#ffd700', '#ff7a00', '#ffffff']
  };

  let canvas = null;
  let ctx = null;
  let width = 0;
  let height = 0;
  let rafId = null;

  const particles = [];
  const bubbles = [];
  const rings = [];
  const beams = [];
  const lightnings = [];
  const flashes = [];

  function ensureCanvas() {
    if (canvas && canvas.isConnected) return true;
    canvas = document.createElement('canvas');
    canvas.id = 'dabali-vfx-canvas';
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9990;';
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    return true;
  }

  function isLowEndDevice() {
    if (document.body && document.body.classList.contains('eco-gpu-mode')) return true;
    const cores = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency || 8) : 8;
    const mem = typeof navigator !== 'undefined' ? (navigator.deviceMemory || 8) : 8;
    return cores <= 4 || mem <= 4;
  }

  function resize() {
    if (!canvas || !ctx) return;
    const maxDpr = isLowEndDevice() ? 1 : 1.5;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function wakeLoop() {
    if (!ensureCanvas()) return;
    if (!rafId) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function getElementCenter(el) {
    if (!el || !el.getBoundingClientRect) return { x: width / 2, y: height / 2 };
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  function burstBubbles(x, y, ingredientId = 'default', count = 14) {
    const palette = INGREDIENT_COLORS[ingredientId] || INGREDIENT_COLORS.default;
    // Bulles 3D brillantes qui éclatent en anneau
    for (let i = 0; i < Math.ceil(count * 0.55); i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 4.8 + 1.8;
      bubbles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.4,
        r: Math.random() * 7 + 4,
        color: palette[i % palette.length],
        alpha: 1,
        life: 0,
        maxLife: 22 + Math.floor(Math.random() * 16)
      });
    }
    // Étincelles & éclaboussures haute vitesse
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = Math.random() * 6.5 + 2.2;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.6,
        size: Math.random() * 4.8 + 2,
        color: palette[i % palette.length],
        alpha: 1,
        decay: 0.025 + Math.random() * 0.02,
        star: i % 4 === 0,
        rot: Math.random() * Math.PI
      });
    }
    wakeLoop();
  }

  function getIntensityScale() {
    const mode = window.DABALI_RUNTIME_FX?.intensity || 'turbo';
    if (mode === 'normal') return 0.65;
    if (mode === 'festif') return 1.5;
    return 1.0;
  }

  function burst(x, y, color = '#ffd700', count = 18) {
    ensureCanvas();
    const safeCount = Math.max(4, Math.min(48, Math.round((count || 18) * getIntensityScale())));
    const cx = Number.isFinite(x) ? x : width / 2;
    const cy = Number.isFinite(y) ? y : height / 2;
    const secondary = '#ffffff';
    for (let i = 0; i < safeCount; i++) {
      const angle = (Math.PI * 2 * i) / safeCount + (Math.random() - 0.5) * 0.45;
      const speed = Math.random() * 6.2 + 2.0;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.4,
        size: Math.random() * 4.6 + 2.2,
        color: i % 4 === 0 ? secondary : color,
        alpha: 1,
        decay: 0.024 + Math.random() * 0.02,
        star: i % 3 === 0,
        rot: Math.random() * Math.PI
      });
    }
    rings.push({ x: cx, y: cy, r: 8, maxR: 54, color, alpha: 0.9, lineWidth: 4.5 });
    wakeLoop();
  }

  function burstTile(tileEl, ingredientId = 'default', intensity = 1) {
    const scale = intensity * getIntensityScale();
    const { x, y } = getElementCenter(tileEl);
    const palette = INGREDIENT_COLORS[ingredientId] || INGREDIENT_COLORS.default;
    burstBubbles(x, y, ingredientId, Math.max(6, Math.round(12 * scale)));
    shockwave(x, y, palette[0], 42 * scale, false);
  }

  function shockwave(x, y, color = '#ffd700', maxRadius = 110, doubleRing = true) {
    rings.push({ x, y, r: 8, maxR: maxRadius, color, alpha: 0.95, lineWidth: 6 });
    if (doubleRing) {
      rings.push({ x, y, r: 4, maxR: maxRadius * 0.68, color: '#ffffff', alpha: 0.9, lineWidth: 3.5 });
    }
    wakeLoop();
  }

  function laserBeam(x1, y1, x2, y2, color = '#ffd700') {
    beams.push({ x1, y1, x2, y2, color, alpha: 1, width: 18 });
    wakeLoop();
  }

  function lightningArc(x1, y1, x2, y2, color = '#38bdf8') {
    const points = [{ x: x1, y: y1 }];
    const segments = 7;
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const jitter = 22;
      points.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * jitter
      });
    }
    points.push({ x: x2, y: y2 });
    lightnings.push({ points, color, alpha: 1 });
    shockwave(x2, y2, color, 50, false);
    wakeLoop();
  }

  function screenShake(intensity = 6, durationMs = 240) {
    const board = document.getElementById('game-board') || document.getElementById('game-container');
    if (!board) return;
    const start = performance.now();
    function step(now) {
      const elapsed = now - start;
      if (elapsed >= durationMs) {
        board.style.transform = '';
        return;
      }
      const decay = 1 - elapsed / durationMs;
      const dx = (Math.random() - 0.5) * 2 * intensity * decay;
      const dy = (Math.random() - 0.5) * 2 * intensity * decay;
      board.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function megaExplosion(x, y, intensity = 1.2) {
    shockwave(x, y, '#ffd700', 145 * intensity, true);
    shockwave(x, y, '#ff5500', 95 * intensity, false);
    burstBubbles(x, y, 'color_bomb', Math.round(36 * intensity));
    flashes.push({ x, y, r: 170 * intensity, alpha: 0.42, color: '#fff3b0' });
    screenShake(Math.min(11, 6 * intensity), 280);
    if (window.DabaliLottie && typeof window.DabaliLottie.playSuperComboHalo === 'function') {
      window.DabaliLottie.playSuperComboHalo(x, y);
    }
    wakeLoop();
  }

  function victoryConfetti() {
    ensureCanvas();
    const colors = ['#ffd700', '#ff7a00', '#00e676', '#38bdf8', '#ff4d6d', '#ffffff'];
    for (let i = 0; i < 95; i++) {
      particles.push({
        x: Math.random() * width,
        y: -20 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 4,
        vy: Math.random() * 3.8 + 2.2,
        size: Math.random() * 7 + 4,
        color: colors[i % colors.length],
        alpha: 1,
        decay: 0.0065,
        confetti: true,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25
      });
    }
    if (window.DabaliLottie && typeof window.DabaliLottie.playVictoryBurst === 'function') {
      window.DabaliLottie.playVictoryBurst();
    }
    wakeLoop();
  }

  function floatingCallout(text, x, y, theme = 'gold') {
    const el = document.createElement('div');
    el.className = `vfx-callout vfx-callout-${theme}`;
    el.textContent = text;
    el.style.left = `${Math.max(70, Math.min(window.innerWidth - 70, x || window.innerWidth / 2))}px`;
    el.style.top = `${Math.max(80, Math.min(window.innerHeight - 120, y || window.innerHeight * 0.42))}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  }

  function drawStar(c, x, y, r, rot) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
    c.restore();
  }

  function tick() {
    ctx.clearRect(0, 0, width, height);

    // 1. Flashes radiaux
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      f.alpha -= 0.035;
      if (f.alpha <= 0) { flashes.splice(i, 1); continue; }
      const grad = ctx.createRadialGradient(f.x, f.y, 4, f.x, f.y, f.r);
      grad.addColorStop(0, f.color);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.save();
      ctx.globalAlpha = f.alpha;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Ondes de choc
    for (let i = rings.length - 1; i >= 0; i--) {
      const ring = rings[i];
      ring.r += (ring.maxR - ring.r) * 0.18;
      ring.alpha -= 0.048;
      if (ring.alpha <= 0) { rings.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = ring.alpha;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = Math.max(1, ring.lineWidth * ring.alpha);
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Faisceaux lasers (halo double-passe sans shadowBlur coûteux sur GPU mobile)
    for (let i = beams.length - 1; i >= 0; i--) {
      const b = beams[i];
      b.alpha -= 0.065;
      b.width *= 0.92;
      if (b.alpha <= 0) { beams.splice(i, 1); continue; }
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalAlpha = b.alpha * 0.35;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width * 1.9;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.globalAlpha = b.alpha;
      ctx.lineWidth = b.width;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = b.width * 0.42;
      ctx.stroke();
      ctx.restore();
    }

    // 4. Éclairs électriques (sans shadowBlur coûteux sur GPU mobile)
    for (let i = lightnings.length - 1; i >= 0; i--) {
      const l = lightnings[i];
      l.alpha -= 0.08;
      if (l.alpha <= 0) { lightnings.splice(i, 1); continue; }
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalAlpha = l.alpha * 0.35;
      ctx.strokeStyle = l.color;
      ctx.lineWidth = 9;
      ctx.beginPath();
      l.points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.globalAlpha = l.alpha;
      ctx.lineWidth = 4.2;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }

    // 5. Bulles 3D qui éclatent
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.x += b.vx;
      b.y += b.vy;
      b.vy += 0.08;
      b.vx *= 0.96;
      b.life += 1;
      b.alpha = 1 - b.life / b.maxLife;
      if (b.life >= b.maxLife) {
        // Mini-éclat final de bulle !
        rings.push({ x: b.x, y: b.y, r: b.r, maxR: b.r * 2.4, color: b.color, alpha: 0.65, lineWidth: 2 });
        bubbles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, b.alpha);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fill();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // Reflet spéculaire 3D sur la bulle
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.32, b.y - b.r * 0.32, Math.max(1.2, b.r * 0.26), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fill();
      ctx.restore();
    }

    // 6. Particules, étoiles & confettis 3D
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.confetti ? 0.09 : 0.16;
      p.vx *= 0.985;
      p.alpha -= p.decay;
      if (p.vRot) p.rot += p.vRot;
      if (p.alpha <= 0 || p.y > height + 40) { particles.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      if (p.confetti) {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.55);
      } else if (p.star) {
        drawStar(ctx, p.x, p.y, p.size * 1.4, p.rot);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const active = particles.length || bubbles.length || rings.length || beams.length || lightnings.length || flashes.length;
    if (active) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }

  window.DabaliVFX = {
    burst,
    burstTile,
    burstBubbles,
    shockwave,
    laserBeam,
    lightningArc,
    megaExplosion,
    screenShake,
    victoryConfetti,
    floatingCallout,
    getElementCenter
  };
})();
