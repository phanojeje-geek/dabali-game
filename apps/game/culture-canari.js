// ============================================================================
// DABALI GAME v7.0 — CULTURE IVOIRIENNE, QUIZ UNITÉ 1-2-3 & CANARI D'OR 3D 🏺✨
// - 30 anecdotes culturelles & culinaires authentiques (Patrimoine UNESCO & CI)
// - Mini-jeu Quiz Express 1-2-3 sur la cuisine et l'unité de la Côte d'Ivoire
// - Canari d'Or 3D interactif : 3 appuis tactiles avec fissures lumineuses,
//   explosion dorée & récompenses réelles (Super Combo, Temps, Coups, Boosters)
// - Message discret unique "Nouveauté v7.0" pour les joueurs qui reviennent !
// ============================================================================
(function () {
    'use strict';

    // 30 anecdotes authentiques (1 par niveau/quartier) célébrant toute la Côte d'Ivoire
    const IVORIAN_CULTURE_FACTS = {
        1:  "🇨🇮 Le savoir-faire de l'Attiéké de Côte d'Ivoire est inscrit au Patrimoine Culturel Immatériel de l'UNESCO (2024) !",
        2:  "🍌 L'Alloco — banane plantain mûre frite — se déguste chaud avec du piment frais et du poisson braisé dans tout Abidjan !",
        3:  "🍲 Le Kedjenou de poulet mijote à l'étouffée dans un canari en terre cuite sans une seule goutte d'eau ajoutée !",
        4:  "🌴 Le Foutou banane accompagné de sauce graine est un pilier des grands repas de famille en Côte d'Ivoire.",
        5:  "🛶 Anono est un village historique Ébrié au bord de la lagune, berceau d'une riche tradition culinaire et de pêche.",
        6:  "🥘 Le Placali à la sauce gombo (kopê) ou sauce graine est l'un des plats préférés des maquis d'Abidjan !",
        7:  "🌺 Le Bissap rouge (infusion d'hibiscus glacée) et le Gnamakoudji (gingembre) rafraîchissent toute la Côte d'Ivoire.",
        8:  "🔥 Le Choukouya (viande grillée épicée au feu de bois) rassemble amis et familles chaque soir dans les maquis.",
        9:  "🎭 La danse traditionnelle Zaouli du peuple Gouro est inscrite au Patrimoine de l'UNESCO pour sa virtuosité unique !",
        10: "🎶 Le Balafon Sénoufo du Nord de la Côte d'Ivoire fait vibrer les fêtes traditionnelles et l'unité nationale.",
        11: "🧵 Le pagne Kita et le pagne Baoulé tissés à la main symbolisent la royauté, la fierté et le savoir-faire ivoirien.",
        12: "🐟 En bord de lagune à Biétry et Marcory, le poisson braisé aux oignons et tomates fraîches parfume les soirées !",
        13: "🌽 Le Kabato (pâte de maïs du Nord) avec sauce gombo ou feuille incarne la richesse gastronomique des savanes.",
        14: "🥘 Le Gouagouassou — ragoût mijoté mêlant aubergines, gombo et viandes — réunit toutes les saveurs du terroir.",
        15: "🏛️ Grand-Bassam, première capitale historique, est classée au Patrimoine Mondial de l'UNESCO.",
        16: "🍚 Le Riz gras (Tchep ivoirien) aux légumes fondants et poisson est le roi des déjeuners conviviaux !",
        17: "🥥 Le Bandji (vin de palme naturel) et le jus de baobab font partie des boissons traditionnelles emblématiques.",
        18: "🛍️ Les grands marchés comme Adjamé et Treichville regorgent d'épices, de piments frais et de produits du terroir.",
        19: "🥁 Le Wôyô (ambiance musicale populaire aux percussions) unit toutes les communes dans la joie !",
        20: "🍲 En Côte d'Ivoire, « Dabali » signifie bien manger ensemble — symbole universel de partage et de fraternité.",
        21: "🌿 La Forêt du Banco est une forêt tropicale primaire rare, véritable poumon vert au cœur même d'Abidjan !",
        22: "👑 La Côte d'Ivoire rassemble plus de 60 ethnies unies autour de l'hospitalité légendaire : l'Akwaba !",
        23: "🌶️ Le piment frais pilé avec oignon et tomate relève aussi bien l'Attiéké que le Foutou ou l'Alloco.",
        24: "🍲 La sauce arachide (sauce pâte d'arachide) onctueuse accompagne à merveille le riz ou le foutou d'igname.",
        25: "🥁 Le Djembé et le tam-tam parleur rythment les grands moments de solidarité d'Est en Ouest du pays.",
        26: "🏙️ Le Plateau, surnommé le « Petit Manhattan » d'Afrique de l'Ouest, domine la lagune Ébrié.",
        27: "🍌 La Côte d'Ivoire est le 1er producteur mondial de cacao et un géant agricole de l'anacarde et de la banane !",
        28: "🍲 Le Claclo (beignet doré de banane plantain écrasée aux épices) est la gourmandise street-food adorée de tous.",
        29: "🤝 « Union – Discipline – Travail » : la devise de la Côte d'Ivoire célèbre la force de vivre ensemble.",
        30: "🏆 Bravo Chef ! Tu as parcouru les 30 quartiers d'Abidjan et célébré toute la gastronomie ivoirienne !"
    };

    // Banque de questions express 1-2-3 sur la cuisine & l'unité de la Côte d'Ivoire
    const UNITY_QUIZ_BANK = [
        {
            q: "Quel plat ivoirien emblématique mijote à l'étouffée dans un canari en terre cuite sans eau ?",
            options: ["Le Kedjenou de poulet 🍲", "La raclette 🧀", "Les sushis 🍣"],
            answer: 0,
            fact: "Le Kedjenou cuit doucement dans son propre jus à l'intérieur d'un canari fermé !"
        },
        {
            q: "Quel savoir-faire culinaire ivoirien a été inscrit au Patrimoine de l'UNESCO en 2024 ?",
            options: ["La fabrication de l'Attiéké 🍚", "Le croissant au beurre 🥐", "La pizza napolitaine 🍕"],
            answer: 0,
            fact: "L'Attiéké, semoule de manioc fermenté, est officiellement reconnu par l'UNESCO !"
        },
        {
            q: "Que signifie le mot « Akwaba » en Côte d'Ivoire ?",
            options: ["Bienvenue / Hospitalité 🤝", "Au revoir 👋", "À demain 🌙"],
            answer: 0,
            fact: "« Akwaba » symbolise l'accueil chaleureux et l'unité fraternelle de la Côte d'Ivoire !"
        },
        {
            q: "De quel fruit est préparé le délicieux Alloco doré ?",
            options: ["De la banane plantain mûre 🍌", "De la pomme verte 🍏", "De la pastèque 🍉"],
            answer: 0,
            fact: "L'Alloco est fait de rondelles de banane plantain mûre frites et servies bien chaudes !"
        },
        {
            q: "Quelle est la devise officielle de la République de Côte d'Ivoire ?",
            options: ["Union – Discipline – Travail 🇨🇮", "Force – Vitesse – Or ⚡", "Terre – Mer – Soleil ☀️"],
            answer: 0,
            fact: "Union, Discipline et Travail portent la cohésion des 60+ peuples de Côte d'Ivoire !"
        },
        {
            q: "Avec quel ingrédient prépare-t-on le célèbre jus de Gnamakoudji ?",
            options: ["Le gingembre frais 🌿", "La menthe poivrée 🍃", "Le chocolat noir 🍫"],
            answer: 0,
            fact: "Le Gnamakoudji est un jus tonique de gingembre, citron et ananas adoré dans tout le pays !"
        },
        {
            q: "Dans quelle ville trouve-t-on la Forêt primaire du Banco en plein cœur urbain ?",
            options: ["Abidjan 🌿", "Paris 🗼", "Dakar 🌊"],
            answer: 0,
            fact: "Le Parc National du Banco est un trésor écologique unique en plein cœur d'Abidjan !"
        },
        {
            q: "Quelle danse traditionnelle ivoirienne célèbre est inscrite au Patrimoine de l'UNESCO ?",
            options: ["Le Zaouli 🎭", "La valse viennoise 🎻", "Le tango 💃"],
            answer: 0,
            fact: "Le Zaouli du peuple Gouro est admiré dans le monde entier pour son rythme et sa grâce !"
        },
        {
            q: "Quelle pâte fondante de manioc se déguste souvent avec la sauce gombo (kopê) ?",
            options: ["Le Placali 🥘", "La baguette 🥖", "Les nouilles 🍜"],
            answer: 0,
            fact: "Le Placali sauce gombo ou sauce graine est un grand classique des maquis ivoiriens !"
        },
        {
            q: "Que veut dire « Dabali » dans le langage convivial ivoirien ?",
            options: ["Un bon repas partagé 🍽️", "Une voiture rapide 🚗", "Un ballon de foot ⚽"],
            answer: 0,
            fact: "Partager le Dabali, c'est célébrer la convivialité, l'amitié et la bonne cuisine !"
        },
        {
            q: "De quelle fleur est tiré le rafraîchissant jus rouge de Bissap ?",
            options: ["L'hibiscus (oseille de Guinée) 🌺", "La lavande 💜", "La tulipe 🌷"],
            answer: 0,
            fact: "Le Bissap glacé à la menthe ou à l'ananas accompagne tous les grands festins !"
        },
        {
            q: "Quelle viande grillée aux épices est la star des soirées au maquis ?",
            options: ["Le Choukouya 🔥", "Le jambon blanc 🥪", "La choucroute 🥬"],
            answer: 0,
            fact: "Le Choukouya de poulet ou de mouton est braisé au feu de bois avec oignons et piment !"
        }
    ];

    const CANARI_REWARDS = [
        { id: 'super_combo', icon: '⚡', title: '+1 SUPER COMBO GRATUIT !', desc: 'Déclenche un méga-combo dès ton prochain niveau !', color: '#FFD700' },
        { id: 'bonus_time',  icon: '⏰', title: '+25 SECONDES DE CHRONO !', desc: '+25s ajoutées automatiquement au prochain niveau !', color: '#38BDF8' },
        { id: 'bonus_moves', icon: '🎯', title: '+5 COUPS BONUS !', desc: '+5 coups gratuits ajoutés au prochain niveau !', color: '#22C55E' },
        { id: 'boosters',    icon: '💣', title: '+1 BOMBE & +1 FOUDRE !', desc: 'Tes boosters ont été rechargés dans ton sac !', color: '#F97316' }
    ];

    const STORAGE_PENDING_BONUS = 'dabali_pending_canari_bonus_v1';
    const STORAGE_WHATS_NEW = 'dabali_whats_new_v7_seen';
    let quizCursor = Math.floor(Math.random() * UNITY_QUIZ_BANK.length);

    function escapeHtmlSafe(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function getFactForLevel(lvl) {
        const n = Math.max(1, parseInt(lvl, 10) || 1);
        if (IVORIAN_CULTURE_FACTS[n]) return IVORIAN_CULTURE_FACTS[n];
        const keys = Object.keys(IVORIAN_CULTURE_FACTS);
        return IVORIAN_CULTURE_FACTS[keys[(n - 1) % keys.length]];
    }

    function pickNextQuestion() {
        const q = UNITY_QUIZ_BANK[quizCursor % UNITY_QUIZ_BANK.length];
        quizCursor = (quizCursor + 1) % UNITY_QUIZ_BANK.length;
        return q;
    }

    function pickCanariReward(isFullBonus = true) {
        if (!isFullBonus) {
            return { id: 'bonus_moves', icon: '🎯', title: '+3 COUPS DE CONSOLATION !', desc: 'Tu as appris une pépite culturelle + 3 coups offerts !', color: '#22C55E', amount: 3 };
        }
        const chosen = CANARI_REWARDS[Math.floor(Math.random() * CANARI_REWARDS.length)];
        return { ...chosen, amount: chosen.id === 'bonus_time' ? 25 : (chosen.id === 'bonus_moves' ? 5 : 1) };
    }

    function savePendingBonus(reward) {
        try {
            const list = JSON.parse(localStorage.getItem(STORAGE_PENDING_BONUS) || '[]');
            list.push(reward);
            localStorage.setItem(STORAGE_PENDING_BONUS, JSON.stringify(list.slice(-4)));
        } catch (_) {}
    }

    function consumePendingBonuses() {
        try {
            const raw = localStorage.getItem(STORAGE_PENDING_BONUS);
            if (!raw) return [];
            localStorage.removeItem(STORAGE_PENDING_BONUS);
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch (_) {
            return [];
        }
    }

    function openCanariBonus({ onRewardClaimed, onClose } = {}) {
        const existing = document.getElementById('canari-bonus-overlay');
        if (existing) existing.remove();

        const question = pickNextQuestion();
        const overlay = document.createElement('div');
        overlay.id = 'canari-bonus-overlay';
        overlay.className = 'canari-bonus-overlay';

        // Mélanger l'affichage des 3 choix tout en gardant la bonne réponse exacte
        const indexedOptions = question.options.map((text, idx) => ({ text, isCorrect: idx === question.answer }));
        for (let i = indexedOptions.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [indexedOptions[i], indexedOptions[j]] = [indexedOptions[j], indexedOptions[i]];
        }

        overlay.innerHTML = `
            <div class="canari-modal-card" id="canari-modal-card">
                <button type="button" class="canari-close-btn" id="canari-close-btn" aria-label="Fermer">&times;</button>
                <div class="canari-pill-badge">🇨🇮 DÉFI UNITÉ &amp; SAVEURS (1-2-3)</div>
                <div class="canari-stage" id="canari-stage">
                    <div class="canari-sunburst" id="canari-sunburst"></div>
                    <img src="assets/sprites/canari_3d.png" alt="Canari d'Or 3D" class="canari-img" id="canari-img" draggable="false">
                    <svg class="canari-cracks-svg" id="canari-cracks-svg" viewBox="0 0 120 120" aria-hidden="true">
                        <path class="crack-path crack-1" d="M58 24 L52 44 L64 58 L55 76" />
                        <path class="crack-path crack-2" d="M64 58 L82 66 L74 84 M52 44 L36 56 L44 74" />
                    </svg>
                </div>
                <div id="canari-body">
                    <h3 class="canari-title">Réponds pour ouvrir le Canari d'Or !</h3>
                    <p class="canari-question">${escapeHtmlSafe(question.q)}</p>
                    <div class="canari-quiz-options" id="canari-quiz-options">
                        ${indexedOptions.map((opt, idx) => `
                            <button type="button" class="canari-quiz-btn" data-correct="${opt.isCorrect ? '1' : '0'}">
                                <span class="quiz-num">${idx + 1}</span>
                                <span>${escapeHtmlSafe(opt.text)}</span>
                            </button>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);

        const closeModal = () => {
            overlay.remove();
            if (typeof onClose === 'function') onClose();
        };

        overlay.querySelector('#canari-close-btn')?.addEventListener('click', closeModal);

        // Étape 1 -> Réponse au Quiz 1-2-3 -> Étape 2 : Casser le Canari 3D en 3 appuis !
        const btns = overlay.querySelectorAll('.canari-quiz-btn');
        btns.forEach(btn => {
            btn.addEventListener('click', () => {
                const isRight = btn.getAttribute('data-correct') === '1';
                btns.forEach(b => {
                    b.disabled = true;
                    if (b.getAttribute('data-correct') === '1') b.classList.add('is-correct');
                    else if (b === btn && !isRight) b.classList.add('is-wrong');
                });

                try {
                    if (window.DabaliAudioPro) {
                        if (isRight) window.DabaliAudioPro.playBalafonChord([523.25, 659.25, 783.99]);
                        else window.DabaliAudioPro.playDjembe('tone', 0, 0.7);
                    }
                } catch (_) {}

                setTimeout(() => {
                    enterCanariCrackPhase(overlay, question.fact, isRight, onRewardClaimed, closeModal);
                }, 620);
            });
        });
    }

    function enterCanariCrackPhase(overlay, factText, isFullBonus, onRewardClaimed, closeModal) {
        const body = overlay.querySelector('#canari-body');
        const stage = overlay.querySelector('#canari-stage');
        const img = overlay.querySelector('#canari-img');
        const sunburst = overlay.querySelector('#canari-sunburst');
        const cracksSvg = overlay.querySelector('#canari-cracks-svg');
        if (!body || !stage || !img) return;

        let taps = 0;
        const requiredTaps = 3;
        const reward = pickCanariReward(isFullBonus);

        stage.classList.add('canari-ready-tap');
        body.innerHTML = `
            <p class="canari-fact-pill">${isFullBonus ? '✅ Bravo !' : '💡 Bon à savoir :'} ${escapeHtmlSafe(factText)}</p>
            <h3 class="canari-title gold-text">🏺 Casse le Canari d'Or !</h3>
            <p class="canari-tap-hint" id="canari-tap-hint">Appuie 3 fois sur le Canari (0/3)</p>
            <div class="canari-progress-dots" id="canari-progress-dots">
                <span></span><span></span><span></span>
            </div>
        `;

        const handleTap = () => {
            if (taps >= requiredTaps) return;
            taps += 1;

            const rect = img.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;

            stage.classList.remove('canari-wobble');
            void stage.offsetWidth;
            stage.classList.add('canari-wobble');

            const dots = overlay.querySelectorAll('#canari-progress-dots span');
            if (dots[taps - 1]) dots[taps - 1].classList.add('filled');

            try {
                if (typeof navigator !== 'undefined' && navigator.vibrate) {
                    navigator.vibrate(taps === 3 ? [60, 40, 120] : 35);
                }
                if (window.DabaliAudioPro && typeof window.DabaliAudioPro.playCanariHit === 'function') {
                    window.DabaliAudioPro.playCanariHit(taps);
                } else if (window.DabaliAudioPro) {
                    window.DabaliAudioPro.playDjembe(taps === 3 ? 'slap' : 'tone', 0, 0.95);
                }
                if (window.DabaliVFX && typeof window.DabaliVFX.burst === 'function') {
                    window.DabaliVFX.burst(cx, cy, '#FFD700', taps === 3 ? 36 : 14);
                }
            } catch (_) {}

            const hintEl = overlay.querySelector('#canari-tap-hint');
            if (taps === 1) {
                cracksSvg?.classList.add('stage-1');
                if (hintEl) hintEl.textContent = 'Encore ! Le Canari se fissure ✨ (1/3)';
            } else if (taps === 2) {
                cracksSvg?.classList.add('stage-2');
                sunburst?.classList.add('bright');
                if (hintEl) hintEl.textContent = 'Un dernier coup ! La lumière dorée sort ! 🔥 (2/3)';
            } else {
                // EXPLOSION DORÉE 3D !
                stage.removeEventListener('click', handleTap);
                stage.classList.remove('canari-ready-tap');
                stage.classList.add('canari-exploded');
                sunburst?.classList.add('exploded');

                try {
                    if (window.DabaliVFX) {
                        if (typeof window.DabaliVFX.megaExplosion === 'function') window.DabaliVFX.megaExplosion(cx, cy, 1.35);
                        if (typeof window.DabaliVFX.victoryConfetti === 'function') window.DabaliVFX.victoryConfetti();
                    }
                    if (window.DabaliAudioPro) {
                        window.DabaliAudioPro.playVoice('youpi', { force: true });
                    }
                } catch (_) {}

                // Appliquer / sauvegarder la récompense gagnée
                if (typeof onRewardClaimed === 'function') {
                    onRewardClaimed(reward);
                } else {
                    savePendingBonus(reward);
                }

                body.innerHTML = `
                    <div class="canari-reward-reveal" style="border-color:${reward.color};">
                        <div class="canari-reward-icon">${reward.icon}</div>
                        <h3 class="canari-reward-title" style="color:${reward.color};">${escapeHtmlSafe(reward.title)}</h3>
                        <p class="canari-reward-desc">${escapeHtmlSafe(reward.desc)}</p>
                    </div>
                    <button type="button" class="canari-claim-btn" id="canari-claim-btn">RÉCUPÉRER &amp; CONTINUER 🚀</button>
                `;
                overlay.querySelector('#canari-claim-btn')?.addEventListener('click', closeModal);
            }
        };

        stage.addEventListener('click', handleTap);
    }

    // Petit message discret 1 fois pour les joueurs qui avaient déjà avancé dans les premiers niveaux !
    function showWhatsNewV7IfNeeded(maxUnlockedLevel) {
        try {
            if (!maxUnlockedLevel || maxUnlockedLevel <= 1) return;
            if (localStorage.getItem(STORAGE_WHATS_NEW) === '1') return;
            localStorage.setItem(STORAGE_WHATS_NEW, '1');

            const toast = document.createElement('div');
            toast.id = 'whats-new-v7-toast';
            toast.className = 'whats-new-v7-toast';
            toast.innerHTML = `
                <div class="wn7-badge">✨ NOUVEAUTÉ DABALI v7.0</div>
                <p class="wn7-text">Nouveaux défis <strong>3D</strong>, <strong>Batailles de Bastions</strong>, <strong>Canari d'Or 🏺</strong> &amp; jeu ultra-fluide dès les premiers niveaux ! Rejoue la carte pour tout découvrir 🇨🇮</p>
                <button type="button" class="wn7-btn" id="wn7-ok-btn">Super, c'est parti !</button>
            `;
            document.body.appendChild(toast);
            toast.querySelector('#wn7-ok-btn')?.addEventListener('click', () => toast.remove());
            setTimeout(() => {
                if (toast.isConnected) toast.remove();
            }, 9500);
        } catch (_) {}
    }

    window.DabaliCulture = {
        IVORIAN_CULTURE_FACTS,
        UNITY_QUIZ_BANK,
        CANARI_REWARDS,
        getFactForLevel,
        openCanariBonus,
        savePendingBonus,
        consumePendingBonuses,
        showWhatsNewV7IfNeeded
    };
})();
