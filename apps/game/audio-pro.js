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
    fever_male: '1.mp3',
    fever_female: '2.mp3',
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

  let fallbackCtx = null;

  function getCtx() {
    if (typeof soundCtx !== 'undefined' && soundCtx) {
      if (soundCtx.state === 'suspended') {
        try { soundCtx.resume().catch(() => {}); } catch (_) {}
      }
      return soundCtx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        if (!fallbackCtx) fallbackCtx = new AC();
        if (fallbackCtx.state === 'suspended') fallbackCtx.resume().catch(() => {});
        return fallbackCtx;
      }
    } catch (_) {}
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
  // 3. DÉTECTION INTELLIGENTE DU GENRE (1.mp3 Masculin / 2.mp3 Féminin)
  // =========================================================================
  const FEMALE_NAMES = new Set([
    // Prénoms ivoiriens & ouest-africains féminins
    'awa', 'aminata', 'amina', 'fatou', 'fatoumata', 'fatim', 'fatima', 'aya', 'akissi', 'adjoua',
    'amenan', 'affoue', 'amoin', 'ahou', 'ablan', 'abiba', 'habiba', 'mariam', 'mariama', 'maimouna',
    'kadiatou', 'kady', 'kadidja', 'khadija', 'salimata', 'salima', 'korotoumou', 'bintou', 'binta',
    'rokia', 'rokiatou', 'djeneba', 'djenabou', 'oumou', 'fanta', 'assetou', 'sita', 'nafi', 'nafissatou',
    'aissata', 'aissatou', 'aicha', 'ramatou', 'ramata', 'mariatou', 'safiatou', 'safi', 'hadja', 'hawa',
    'nana', 'nadia', 'nadiatou', 'mamy', 'mamie', 'maman', 'tata', 'tante', 'mademoiselle', 'madame',
    'adjara', 'adjaratou', 'karidja', 'karidjatou', 'alima', 'alimata', 'masseni', 'djamilatou', 'djamila',
    'sanata', 'minata', 'saran', 'kany', 'kanny', 'bamba', 'ndeye', 'astou', 'coumba', 'khady', 'adja',
    // Prénoms francophones & internationaux féminins
    'marie', 'esther', 'grace', 'sarah', 'sara', 'ruth', 'raissa', 'nadege', 'prisca', 'priscille',
    'cynthia', 'christelle', 'christine', 'natacha', 'melissa', 'ornella', 'jocelyne', 'edwige',
    'tatiana', 'vanessa', 'jessica', 'sandrine', 'mireille', 'paule', 'pauline', 'laure', 'laurence',
    'laura', 'ines', 'chloe', 'lea', 'emma', 'carine', 'karine', 'fabiola', 'linda', 'pamela',
    'stephanie', 'elodie', 'aurore', 'clarisse', 'lydie', 'edith', 'solange', 'odette', 'sylvie',
    'celine', 'aline', 'audrey', 'deborah', 'rebecca', 'naomi', 'naomie', 'eunice', 'elisabeth',
    'elizabeth', 'benedicte', 'esperance', 'reine', 'princesse', 'princess', 'queen', 'lady', 'miss',
    'fille', 'chouchou', 'bebe', 'angele', 'angelique', 'angela', 'anna', 'anne', 'annie', 'anita',
    'brigitte', 'bernadette', 'beatrice', 'blanche', 'camille', 'carole', 'caroline', 'catherine',
    'cecile', 'chantal', 'charlotte', 'claire', 'claudine', 'colette', 'corinne', 'danielle', 'delphine',
    'denise', 'diane', 'dorothee', 'eliane', 'elise', 'emilie', 'estelle', 'evelyne', 'fabienne',
    'fanny', 'florence', 'francine', 'francoise', 'gabrielle', 'genevieve', 'ghislaine', 'gisele',
    'helene', 'henriette', 'hortense', 'irene', 'isabelle', 'jacqueline', 'jeanne', 'jennifer',
    'joelle', 'josephine', 'josiane', 'judith', 'julie', 'julienne', 'juliette', 'justine', 'laetitia',
    'leila', 'liliane', 'lise', 'louise', 'lucie', 'luce', 'madeleine', 'magali', 'manon', 'margaux',
    'marguerite', 'marina', 'marine', 'marion', 'marlene', 'marthe', 'martine', 'mathilde', 'maud',
    'melanie', 'michele', 'michelle', 'monique', 'muriel', 'myriam', 'nadine', 'nathalie', 'nicole',
    'nina', 'noelle', 'noemie', 'oceane', 'olivia', 'ophelie', 'patricia', 'peggy', 'perrine',
    'rachel', 'rachelle', 'regine', 'renee', 'romane', 'rose', 'rosalie', 'roseline', 'roxane',
    'sabine', 'sabrina', 'salome', 'sandra', 'severine', 'simone', 'sofia', 'sonia', 'sophie',
    'stella', 'suzanne', 'tania', 'therese', 'valerie', 'veronique', 'victoire', 'victoria',
    'virginie', 'viviane', 'yasmina', 'yasmine', 'yolande', 'yvette', 'yvonne', 'zoe', 'diane',
    'ariane', 'arielle', 'armelle', 'astrid', 'axelle', 'barbara', 'berenice', 'betty', 'bianca',
    'candice', 'capucine', 'cassandra', 'celia', 'charlene', 'chiara', 'cindie', 'cindy', 'clemence',
    'coline', 'constance', 'coralie', 'daphne', 'diana', 'doriane', 'elena', 'eleonore', 'elisa',
    'elisa', 'elsa', 'emmanuelle', 'eva', 'eve', 'flore', 'gaelle', 'gloria', 'gwenaelle', 'hannah',
    'heloise', 'ines', 'iris', 'jade', 'janine', 'jeannette', 'jeannine', 'johanna', 'joyce',
    'karen', 'kelly', 'kim', 'lara', 'larissa', 'lauriane', 'lena', 'leonie', 'leslie', 'lina',
    'lisa', 'lola', 'lou', 'louna', 'lucile', 'lydia', 'maeva', 'magalie', 'maelys', 'manuela',
    'marcela', 'margot', 'marianne', 'marjolaine', 'maryline', 'maryse', 'maureen', 'maylis',
    'megan', 'megane', 'melina', 'meline', 'melodie', 'morgane', 'mylene', 'naima', 'nancy',
    'nawel', 'nelly', 'nora', 'norah', 'odille', 'odile', 'orlane', 'paola', 'pascale', 'penelope',
    'priscilla', 'raphaelle', 'romaine', 'roselyne', 'samira', 'sana', 'sharon', 'sheila', 'shirley',
    'sidonie', 'solene', 'soraya', 'stacy', 'stella', 'tessa', 'tiffany', 'valentine', 'wendy', 'zahra'
  ]);

  const MALE_NAMES = new Set([
    // Prénoms ivoiriens & ouest-africains masculins
    'kevin', 'keke', 'stephane', 'phano', 'koffi', 'kouassi', 'yao', 'kouadio', 'konan', 'kouame',
    'nguessan', 'brou', 'aka', 'akpa', 'gnagne', 'gbagbo', 'soro', 'ouattara', 'bakayoko', 'kone',
    'coulibaly', 'diallo', 'traore', 'toure', 'bamba', 'cisse', 'fofana', 'keita', 'kamara', 'camara',
    'ibrahim', 'ibrahima', 'moussa', 'mamadou', 'seydou', 'issa', 'aboubacar', 'abou', 'bakary',
    'dramane', 'adama', 'souleymane', 'abdoulaye', 'abdoul', 'lacina', 'lassina', 'ousmane', 'ismael',
    'mohamed', 'mohammed', 'tidiane', 'amadou', 'cheick', 'cheikh', 'karim', 'yacouba', 'daouda',
    'sekou', 'harouna', 'salif', 'salifou', 'alassane', 'lassana', 'madou', 'siaka', 'boubacar',
    'bouba', 'modibo', 'mahamadou', 'moustapha', 'mustapha', 'hamadou', 'hamidou', 'idrissa', 'idris',
    'zakaria', 'soumaila', 'noumory', 'tiemoko', 'kader', 'abdel', 'ali', 'aliou', 'pape', 'papa',
    // Prénoms francophones & internationaux masculins
    'jean', 'serge', 'franck', 'frank', 'patrick', 'eric', 'arnaud', 'fabrice', 'rodrigue',
    'wilfried', 'landry', 'cedric', 'thierry', 'didier', 'olivier', 'yves', 'marc', 'luc', 'paul',
    'pierre', 'david', 'samuel', 'daniel', 'emmanuel', 'junior', 'ange', 'boris', 'brice',
    'christian', 'cyrille', 'cyril', 'hermann', 'hugues', 'joel', 'jonathan', 'julien', 'laurent',
    'loic', 'mathieu', 'matthieu', 'maxime', 'michael', 'mickael', 'michel', 'nicolas', 'pascal',
    'quentin', 'raphael', 'romain', 'sebastien', 'sylvain', 'thomas', 'ulrich', 'valentin', 'vincent',
    'xavier', 'yannick', 'yann', 'alain', 'alex', 'alexandre', 'alexis', 'andre', 'anthony', 'antoine',
    'armand', 'arthur', 'augustin', 'aurelien', 'axel', 'baptiste', 'bastien', 'benjamin', 'benoit',
    'bernard', 'bertrand', 'bruno', 'charles', 'christophe', 'claude', 'clement', 'damien', 'denis',
    'dimitri', 'dylan', 'edouard', 'elias', 'elijah', 'enzo', 'etienne', 'ezra', 'fabien', 'felix',
    'florent', 'florian', 'francois', 'frederic', 'gabriel', 'gael', 'gauthier', 'geoffrey', 'georges',
    'gerald', 'gerard', 'ghislain', 'gilbert', 'gilles', 'gregoire', 'gregory', 'guillaume', 'guy',
    'henri', 'herve', 'hugo', 'ivan', 'jacques', 'jeremie', 'jeremy', 'jerome', 'johan', 'jordan',
    'jose', 'joseph', 'joshua', 'jules', 'justin', 'karl', 'ken', 'kenneth', 'leo', 'leon', 'leonard',
    'lionel', 'louis', 'luca', 'lucas', 'ludovic', 'manuel', 'marcel', 'martial', 'martin', 'mateo',
    'matteo', 'maurice', 'max', 'mehdi', 'mika', 'nathan', 'noa', 'noah', 'noel', 'omar', 'oscar',
    'patrice', 'philippe', 'raymond', 'regis', 'remi', 'remy', 'renaud', 'rene', 'richard', 'robert',
    'robin', 'roger', 'roland', 'sacha', 'samir', 'simon', 'stephan', 'steve', 'steven', 'theo',
    'theophile', 'thibault', 'timothee', 'tony', 'tristan', 'victor', 'william', 'willy', 'yanis',
    'yohann', 'youssef', 'boss', 'chef', 'king', 'garcon', 'tonton', 'roi', 'prince', 'baba', 'kaka'
  ]);

  function normalizeNameToken(raw) {
    if (!raw || typeof raw !== 'string') return '';
    const cleaned = raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z\s'-]/g, ' ')
      .trim();
    if (!cleaned) return '';
    return cleaned.split(/[\s'-]+/)[0] || '';
  }

  const NEUTRAL_PREFIXES = new Set(['chef', 'boss', 'dj', 'mc', 'dr', 'el', 'le', 'la', 'the', 'super', 'pro']);

  function detectPlayerGender(rawName) {
    const fullTokens = String(rawName || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z\s'-]/g, ' ')
      .trim()
      .split(/[\s'-]+/)
      .filter(Boolean);

    if (fullTokens.length === 0) return 'male';

    // Priorité 1 : chercher un prénom féminin ou masculin non-titre (gère "Chef Fatoumata", "Marie-Laure", "Boss Aminata")
    for (let i = 0; i < fullTokens.length; i++) {
      const tok = fullTokens[i];
      if (NEUTRAL_PREFIXES.has(tok) && fullTokens.length > 1) continue;
      if (FEMALE_NAMES.has(tok)) return 'female';
      if (MALE_NAMES.has(tok)) return 'male';
    }

    // Priorité 2 : heuristique sur le premier token significatif (terminaisons féminines ivoiriennes & francophones)
    const primary = fullTokens.find(t => !NEUTRAL_PREFIXES.has(t)) || fullTokens[0];
    if (
      primary.length >= 4 &&
      /(atou|etou|aissa|ette|elle|ienne|ine|euse|anne|line|tine|oise|ice|ia|ya|na|la|ra|sa|ta|wa|da)$/.test(primary)
    ) {
      return 'female';
    }
    return 'male';
  }

  function getCurrentPlayerName() {
    try {
      if (typeof playerName === 'string' && playerName.trim()) return playerName.trim();
      if (typeof localStorage !== 'undefined') {
        const stored = localStorage.getItem('dabali_player_name');
        if (stored && stored.trim()) return stored.trim();
      }
    } catch (_) {}
    return '';
  }

  function resolveVoiceKey(key, customName) {
    if (key === 'abidjan_fever') {
      const nameToCheck = typeof customName === 'string' ? customName : getCurrentPlayerName();
      return detectPlayerGender(nameToCheck) === 'female' ? 'fever_female' : 'fever_male';
    }
    return key;
  }

  // =========================================================================
  // 4. LECTEUR VOICE PACK ELEVENLABS (PLUG & PLAY)
  // =========================================================================
  function playVoice(key, { force = false } = {}) {
    if (window.DABALI_RUNTIME_FX && window.DABALI_RUNTIME_FX.voicesEnabled === false) return;
    const vol = getVol();
    const resolvedKey = resolveVoiceKey(key);
    if (vol <= 0 || !VOICE_MAP[resolvedKey]) return;

    // Anti-chevauchement : évite 2 voix superposées en moins de 950 ms
    const nowMs = Date.now();
    if (!force && nowMs - lastVoiceAt < 950) return;

    const cached = voiceCache.get(resolvedKey);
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

    const src = `${VOICE_BASE}${VOICE_MAP[resolvedKey]}`;
    const audio = new Audio();
    audio.preload = 'auto';
    audio.oncanplaythrough = () => {
      if (!voiceCache.has(resolvedKey)) {
        voiceCache.set(resolvedKey, audio);
        triggerAudio(audio);
      }
    };
    audio.onerror = () => {
      voiceCache.set(resolvedKey, false);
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

  // Effet sonore réaliste de frappe & bris de terre cuite pour le Canari d'Or 3D (Taps 1, 2, 3) !
  function playCanariHit(tapNum = 1) {
    const vol = Math.max(0.35, getVol());
    const ctx = getCtx();
    if (!ctx || (typeof isSoundOn !== 'undefined' && !isSoundOn)) return;
    const now = ctx.currentTime;

    // 1. Résonance creuse de terre cuite (plus aiguë à chaque fissure !)
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = tapNum === 1 ? 310 : (tapNum === 2 ? 430 : 560);
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.48, now + (tapNum === 3 ? 0.24 : 0.14));
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.45 * vol, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + (tapNum === 3 ? 0.28 : 0.16));
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.30);

    // 2. Clac / craquement de céramique (bruit filtré bande étroite)
    const dur = tapNum === 3 ? 0.32 : 0.11;
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, dur);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(tapNum === 3 ? 2200 : (1400 + tapNum * 300), now);
    filt.Q.value = tapNum === 3 ? 1.8 : 4.0;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.38 * vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filt);
    filt.connect(ng);
    ng.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + dur + 0.02);

    // 3. Montée musicale balafon / carillon doré !
    if (tapNum === 1) {
      playBalafonNote(523.25, 0.02, 0.85);
    } else if (tapNum === 2) {
      playBalafonNote(659.25, 0.02, 0.9);
      playBalafonNote(783.99, 0.09, 0.9);
    } else {
      playBalafonChord([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.04);
      playDjembeRoll('victory');
    }
  }

  window.DabaliAudioPro = {
    VOICE_MAP,
    detectPlayerGender,
    resolveVoiceKey,
    playDjembe,
    playDjembeRoll,
    playBalafonNote,
    playBalafonChord,
    playShekere,
    playAgogo,
    playCanariHit,
    playVoice,
    playComboVoiceForCount
  };
})();
