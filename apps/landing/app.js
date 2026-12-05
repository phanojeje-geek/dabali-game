(() => {
  // 1. Résolution dynamique du lien vers le jeu :
  // - En local (dabaligame.localhost:3001 / localhost) -> http://game.localhost:3002/
  // - En production (dabaligame.fun) -> https://game.dabaligame.fun/
  const host = window.location.hostname;
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host.endsWith('.localhost');
  const gameUrl = isLocal ? 'http://game.localhost:3002/' : 'https://game.dabaligame.fun/';

  document.querySelectorAll('.js-play-link').forEach(link => {
    link.setAttribute('href', gameUrl);
  });

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // 2. Canvas particules 3D / bulles dorées + explosions interactives sur les cartes combos
  const canvas = document.getElementById('hero-particles');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  const ambientBubbles = [];
  const bursts = [];
  const rings = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  const COLORS = ['#ffd700', '#ff7a00', '#00d66c', '#38bdf8', '#ff4d6d'];
  for (let i = 0; i < 34; i++) {
    ambientBubbles.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 4.5 + 1.5,
      vy: -(Math.random() * 0.45 + 0.15),
      vx: (Math.random() - 0.5) * 0.25,
      color: COLORS[i % COLORS.length],
      alpha: Math.random() * 0.35 + 0.12
    });
  }

  function spawnComboPreview(x, y, type) {
    const palette = type === 'striped' ? ['#ffd700', '#fff7cc', '#ff9f1c']
      : type === 'wrapped' ? ['#ff5500', '#ffd700', '#ff2a54']
      : type === 'fish' ? ['#38bdf8', '#00f5d4', '#ffd700']
      : ['#ffd700', '#ff4d6d', '#00e676', '#38bdf8', '#c084fc'];

    rings.push({ x, y, r: 10, maxR: 150, alpha: 0.95, color: palette[0], lineWidth: 6 });
    rings.push({ x, y, r: 4, maxR: 95, alpha: 0.85, color: '#ffffff', lineWidth: 3 });

    for (let i = 0; i < 42; i++) {
      const angle = (Math.PI * 2 * i) / 42 + (Math.random() - 0.5) * 0.25;
      const speed = Math.random() * 6.5 + 2.5;
      bursts.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        r: Math.random() * 6 + 3,
        color: palette[i % palette.length],
        alpha: 1,
        decay: Math.random() * 0.02 + 0.014,
        isBubble: i % 3 === 0
      });
    }
  }

  document.querySelectorAll('.combo-card').forEach(card => {
    card.addEventListener('click', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX || (rect.left + rect.width / 2);
      const y = e.clientY || (rect.top + rect.height / 2);
      spawnComboPreview(x, y, card.dataset.combo || 'supreme');
    });
  });

  function animate() {
    ctx.clearRect(0, 0, width, height);

    // Bulles d'ambiance
    for (const b of ambientBubbles) {
      b.x += b.vx;
      b.y += b.vy;
      if (b.y < -10) { b.y = height + 10; b.x = Math.random() * width; }
      if (b.x < -10) b.x = width + 10;
      if (b.x > width + 10) b.x = -10;

      ctx.save();
      ctx.globalAlpha = b.alpha;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = b.color;
      ctx.fill();
      ctx.restore();
    }

    // Ondes de choc
    for (let i = rings.length - 1; i >= 0; i--) {
      const ring = rings[i];
      ring.r += (ring.maxR - ring.r) * 0.14;
      ring.alpha -= 0.035;
      if (ring.alpha <= 0) {
        rings.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = ring.alpha;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = ring.lineWidth * ring.alpha;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particules & bulles éclatantes
    for (let i = bursts.length - 1; i >= 0; i--) {
      const p = bursts[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.14;
      p.vx *= 0.97;
      p.alpha -= p.decay;
      if (p.alpha <= 0) {
        bursts.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      if (p.isBubble) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.fill();
      }
      ctx.restore();
    }

    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
})();


// Modale Guide Visuel d'installation APK Android (affichée avant téléchargement)
(() => {
  const modal = document.getElementById('apk-guide-modal');
  const openBtn = document.getElementById('btn-open-apk-guide');
  const closeBtn = document.getElementById('btn-close-apk-guide');
  const cancelBtn = document.getElementById('btn-cancel-apk-guide');
  const dlBtn = document.getElementById('btn-confirm-apk-download');
  const fbBox = document.getElementById('apk-download-feedback');
  if (!modal || !openBtn) return;

  const openModal = () => {
    fbBox?.classList.add('hidden');
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  };
  const closeModal = () => {
    modal.classList.add('hidden');
    document.body.style.overflow = '';
  };

  openBtn.addEventListener('click', openModal);
  closeBtn?.addEventListener('click', closeModal);
  cancelBtn?.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeModal();
  });
  dlBtn?.addEventListener('click', () => {
    fbBox?.classList.remove('hidden');
  });
})();
