// Dabali Game v3 — Moteur Audio Pro : Djembé Réaliste + Balafon + Shekere + Voice Pack ElevenLabs
// Aucun fichier audio externe obligatoire pour les SFX : synthèse Web Audio HD + lecture auto des voix MP3 dès qu'elles sont déposées dans assets/audio/voices/

(() => {
  const VOICE_BASE = 'assets/audio/voices/';
  const VOICE_MAP = {
    // Combos & cascades
    doux: 'voice_doux_de.mp3',
    waouh: 'voice_waouh.mp3',
    youpi: 'voice_youpi.mp3',
    gate: 'voice_gate.mp3',
    garba_royal: 'voice_garba_royal.mp3',
    abidjan_fever: 'voice_abidjan_fever.mp3',
    // Actions & événements
    bon_dabali: 'voice_bon_dabali.mp3',
    super_combo: 'voice_super_combo.mp3',
    victoire: 'voice_victoire.mp3',
    bravo_chef: 'voice_bravo_chef.mp3',
    dommage: 'voice_dommage.mp3',
    bonus_temps: 'voice_bonus_temps.mp3',
    bienvenue: 'voice_bienvenue.mp3',
    code_promo: 'voice_code_promo.mp3'
  };

  // Cache de disponibilité des voix MP3 (évite les requêtes répétées si un fichier n'est pas encore ajouté)
  const voiceCache = new Map(); // key => HTMLAudioElement | false
  let lastVoiceAt = 0;
  let activeVoiceEl = null;

  function getCtx() {
    if (typeof soundCtx !== 'undefined' && soundCtx) {
      if (soundCtx.state === 'suspended') {
        try { soundCtx.resume().catch(() => {}); } catch (_) {}
      }
      return soundCtx;
    }
    return null;
  }

  function getVol() {
    if (typeof isSoundOn !== 'undefined' && !isSoundOn) return 0;
    const v = (typeof soundVolume === 'number') ? soundVolume : 0.8;
    return Math.max(0, Math.min(1, v));
  }

  function createNoiseBuffer(ctx, durationSec) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  // =========================================================================
  // 1. VRAI DJEMBÉ SYNTHÉTISÉ (3 FRAPPES AUTHENTIQUES : BASS "GOUN", TONE "GO", SLAP "PA")
  // =========================================================================
  function playDjembe(stroke = 'tone', delaySec = 0, gainScale = 1) {
    if (window.DABALI_RUNTIME_FX && window.DABALI_RUNTIME_FX.djembeEnabled === false) return;
    const vol = getVol() * gainScale;
    const ctx = getCtx();
    if (!ctx || vol <= 0) return;

    const now = ctx.currentTime + Math.max(0, delaySec);

    if (stroke === 'bass') {
      // Frappe "Goun" (centre peau) : grave rond + résonance fût bois
      const osc = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(64, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.28);

      bodyGain.gain.setValueAtTime(0.001, now);
      bodyGain.gain.linearRampToValueAtTime(0.42 * vol, now + 0.006);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);

      osc.connect(bodyGain);
      bodyGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (stroke === 'slap') {
      // Frappe "Pa" (bord peau) : claquement sec + harmonique aiguë tendue
      const osc = ctx.createOscillator();
      const g1 = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(195, now + 0.09);
      g1.gain.setValueAtTime(0.30 * vol, now);
      g1.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g1);
      g1.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);

      // Transitoire peau claquée (bruit filtré bande passante)
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 0.07);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400, now);
      filter.Q.setValueAtTime(1.8, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.34 * vol, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      noise.connect(filter);
      filter.connect(ng);
      ng.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.07);
    } else {
      // Frappe "Go" (tonique chaude)
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const g = ctx.createGain();
      const og = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(250, now);
      osc.frequency.exponentialRampToValueAtTime(148, now + 0.14);

      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(385, now);
      overtone.frequency.exponentialRampToValueAtTime(220, now + 0.10);

      g.gain.setValueAtTime(0.32 * vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      og.gain.setValueAtTime(0.14 * vol, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

      osc.connect(g);
      overtone.connect(og);
      g.connect(ctx.destination);
      og.connect(ctx.destination);
      osc.start(now);
      overtone.start(now);
      osc.stop(now + 0.19);
      overtone.stop(now + 0.12);
    }
  }

  // Roulement de Djembé festif (Victoire, Super-Combo, Bonus)
  function playDjembeRoll(pattern = 'victory') {
    if (getVol() <= 0) return;
    if (pattern === 'victory') {
      // Pattern polyrythmique ivoirien rapide : Goun - Go - Pa - Go - Pa - Pa - GOUN!
      const seq = [
        ['bass', 0.00, 1.0],
        ['tone', 0.09, 0.85],
        ['slap', 0.18, 0.95],
        ['tone', 0.26, 0.85],
        ['slap', 0.34, 1.0],
        ['slap', 0.42, 1.05],
        ['bass', 0.52, 1.2],
        ['slap', 0.54, 1.1]
      ];
      seq.forEach(([s, d, g]) => playDjembe(s, d, g));
      playBalafonChord([523.25, 659.25, 783.99, 1046.5], 0.50);
    } else if (pattern === 'combo') {
      playDjembe('bass', 0.00, 0.95);
      playDjembe('tone', 0.07, 0.85);
      playDjembe('slap', 0.14, 1.0);
    } else {
      playDjembe('tone', 0.00, 0.8);
      playDjembe('slap', 0.08, 0.9);
    }
  }

  // =========================================================================
  // 2. BALAFON BOISÉ & SHEKERE (CALEBASSE) & CLOCHE AGOGÔ
  // =========================================================================
  function playBalafonNote(freq = 523.25, delaySec = 0, gainScale = 1) {
    const vol = getVol() * gainScale;
    const ctx = getCtx();
    if (!ctx || vol <= 0) return;

    const now = ctx.currentTime + Math.max(0, delaySec);
    // Fondamentale chaude + 2e partiel boisé (lame en bois + calebasse résonateur)
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g1 = ctx.createGain();
    const g2 = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.98, now);

    g1.gain.setValueAtTime(0.001, now);
    g1.gain.linearRampToValueAtTime(0.24 * vol, now + 0.005);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    g2.gain.setValueAtTime(0.09 * vol, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(ctx.destination);
    g2.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.30);
    osc2.stop(now + 0.075);
  }

  function playBalafonChord(freqs, startDelay = 0) {
    freqs.forEach((f, idx) => playBalafonNote(f, startDelay + idx * 0.055, 0.9));
  }

  function playShekere(delaySec = 0, gainScale = 0.7) {
    const vol = getVol() * gainScale;
    const ctx = getCtx();
    if (!ctx || vol <= 0) return;

    const now = ctx.currentTime + Math.max(0, delaySec);
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 0.09);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(5200, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18 * vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    noise.connect(hp);
    hp.connect(g);
    g.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.09);
  }

  function playAgogo(high = true, delaySec = 0) {
    const vol = getVol();
    const ctx = getCtx();
    if (!ctx || vol <= 0) return;
    const now = ctx.currentTime + delaySec;
    const base = high ? 880 : 620;
    [base, base * 1.48].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime((i === 0 ? 0.14 : 0.08) * vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    });
  }

  // =========================================================================
  // 3. LECTEUR VOICE PACK ELEVENLABS (PLUG & PLAY)
  // =========================================================================
  function playVoice(key, { force = false } = {}) {
    if (window.DABALI_RUNTIME_FX && window.DABALI_RUNTIME_FX.voicesEnabled === false) return;
    const vol = getVol();
    if (vol <= 0 || !VOICE_MAP[key]) return;

    // Anti-chevauchement : évite 2 voix superposées en moins de 950 ms
    const nowMs = Date.now();
    if (!force && nowMs - lastVoiceAt < 950) return;

    const cached = voiceCache.get(key);
    if (cached === false) return; // Fichier MP3 pas encore ajouté par le créateur

    lastVoiceAt = nowMs;

    const triggerAudio = (el) => {
      try {
        if (activeVoiceEl && activeVoiceEl !== el) {
          activeVoiceEl.pause();
          activeVoiceEl.currentTime = 0;
        }
        el.currentTime = 0;
        el.volume = Math.min(1, vol * 0.98);
        activeVoiceEl = el;
        el.play().catch(() => {});
      } catch (_) {}
    };

    if (cached instanceof HTMLAudioElement) {
      triggerAudio(cached);
      return;
    }

    const src = `${VOICE_BASE}${VOICE_MAP[key]}`;
    const audio = new Audio();
    audio.preload = 'auto';
    audio.oncanplaythrough = () => {
      if (!voiceCache.has(key)) {
        voiceCache.set(key, audio);
        triggerAudio(audio);
      }
    };
    audio.onerror = () => {
      voiceCache.set(key, false);
    };
    audio.src = src;
  }

  function playComboVoiceForCount(comboStep, matchSize = 3) {
    if (matchSize >= 7 || comboStep >= 5) {
      playDjembeRoll('combo');
      playVoice('abidjan_fever');
    } else if (matchSize >= 5 || comboStep === 4) {
      playDjembe('slap', 0, 1.0);
      playDjembe('bass', 0.08, 0.9);
      playVoice('garba_royal');
    } else if (comboStep === 3) {
      playDjembe('slap', 0, 0.9);
      playVoice('gate');
    } else if (comboStep === 2 || matchSize === 4) {
      playDjembe('tone', 0, 0.85);
      playVoice(matchSize === 4 ? 'waouh' : 'doux');
    }
  }

  window.DabaliAudioPro = {
    VOICE_MAP,
    playDjembe,
    playDjembeRoll,
    playBalafonNote,
    playBalafonChord,
    playShekere,
    playAgogo,
    playVoice,
    playComboVoiceForCount
  };
})();
