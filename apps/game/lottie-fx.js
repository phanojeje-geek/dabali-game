// Dabali Game v3 — Contrôleur Lottie Vectoriel (100% embarqué & compatible Hors-Ligne)
(() => {
  // Animation Lottie JSON légère : Étoile 3D + Anneau radial doré (60 FPS)
  function createStarBurstLottie(colorRgb = [1, 0.84, 0], size = 240) {
    return {
      v: '5.7.4',
      fr: 60,
      ip: 0,
      op: 45,
      w: size,
      h: size,
      nm: 'DabaliBurst',
      ddd: 0,
      assets: [],
      layers: [
        {
          ddd: 0,
          ind: 1,
          ty: 4,
          nm: 'GlowRing',
          sr: 1,
          ks: {
            o: { a: 1, k: [{ t: 0, s: [95], e: [0] }, { t: 40, s: [0] }] },
            r: { a: 0, k: 0 },
            p: { a: 0, k: [size / 2, size / 2, 0] },
            a: { a: 0, k: [0, 0, 0] },
            s: { a: 1, k: [{ t: 0, s: [15, 15, 100], e: [130, 130, 100] }, { t: 40, s: [130, 130, 100] }] }
          },
          shapes: [
            {
              ty: 'el',
              p: { a: 0, k: [0, 0] },
              s: { a: 0, k: [size * 0.65, size * 0.65] }
            },
            {
              ty: 'st',
              c: { a: 0, k: [...colorRgb, 1] },
              o: { a: 0, k: 100 },
              w: { a: 1, k: [{ t: 0, s: [16], e: [2] }, { t: 40, s: [2] }] }
            }
          ],
          ip: 0,
          op: 45,
          st: 0
        },
        {
          ddd: 0,
          ind: 2,
          ty: 4,
          nm: 'StarCore',
          sr: 1,
          ks: {
            o: { a: 1, k: [{ t: 0, s: [100], e: [100] }, { t: 25, s: [100], e: [0] }, { t: 42, s: [0] }] },
            r: { a: 1, k: [{ t: 0, s: [0], e: [180] }, { t: 42, s: [180] }] },
            p: { a: 0, k: [size / 2, size / 2, 0] },
            a: { a: 0, k: [0, 0, 0] },
            s: { a: 1, k: [{ t: 0, s: [10, 10, 100], e: [115, 115, 100] }, { t: 24, s: [115, 115, 100], e: [0, 0, 100] }, { t: 42, s: [0, 0, 100] }] }
          },
          shapes: [
            {
              ty: 'sr',
              sy: 1,
              pt: { a: 0, k: 6 },
              p: { a: 0, k: [0, 0] },
              r: { a: 0, k: 0 },
              ir: { a: 0, k: size * 0.14 },
              or: { a: 0, k: size * 0.34 }
            },
            {
              ty: 'fl',
              c: { a: 0, k: [...colorRgb, 1] },
              o: { a: 0, k: 95 }
            }
          ],
          ip: 0,
          op: 45,
          st: 0
        }
      ]
    };
  }

  function playAt(x, y, colorRgb, size = 220) {
    if (window.DABALI_RUNTIME_FX && window.DABALI_RUNTIME_FX.lottieEnabled === false) return false;
    if (typeof window.lottie === 'undefined') return false;
    const holder = document.createElement('div');
    holder.style.cssText = `position:fixed;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;pointer-events:none;z-index:9995;`;
    document.body.appendChild(holder);

    try {
      const anim = window.lottie.loadAnimation({
        container: holder,
        renderer: 'svg',
        loop: false,
        autoplay: true,
        animationData: createStarBurstLottie(colorRgb, size)
      });
      anim.addEventListener('complete', () => {
        anim.destroy();
        holder.remove();
      });
      setTimeout(() => {
        if (holder.isConnected) {
          try { anim.destroy(); } catch {}
          holder.remove();
        }
      }, 1100);
      return true;
    } catch {
      holder.remove();
      return false;
    }
  }

  window.DabaliLottie = {
    playSuperComboHalo(x, y) {
      playAt(x || window.innerWidth / 2, y || window.innerHeight / 2, [1, 0.84, 0], 220);
    },
    playVictoryBurst() {
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight * 0.42;
      playAt(cx, cy, [1, 0.84, 0], 300);
      setTimeout(() => playAt(cx - 85, cy - 35, [0, 0.85, 0.45], 190), 140);
      setTimeout(() => playAt(cx + 85, cy - 35, [1, 0.45, 0], 190), 260);
    },
    playGiftSparkle() {
      playAt(window.innerWidth / 2, window.innerHeight * 0.46, [0.22, 0.74, 0.97], 260);
    }
  };
})();
