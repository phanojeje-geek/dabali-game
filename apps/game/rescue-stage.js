// ============================================================================
// DABALI GAME v7.0 — MOTEUR SCÉNARIOS 3D VIVANTS 60 FPS (NIV. 3 → 29)
// 4 modes de sauvetage 3D inspirés des grands hits (100% univers Côte d'Ivoire) :
//  1. 'labyrinth'      : 3 étages en S (6 à 9 obstacles) + 3 décors (Caverne, Banco, Maquis)
//  2. 'rockfall_lava'  : Chute de rochers & lave qui monte sous le personnage !
//  3. 'hanging_heart'  : Pont suspendu + Jauge de Cœur ❤️ + Grille verrouillée 🔒 !
//  4. 'overhead_tunnel': Prédateur 3D (Serpent / Araignée / Croco) dans un tunnel en haut !
// - 5 héros 3D jouables en solo ou duo : Chef Koffi, Apprentie Aya, Mama Adjoua,
//   Petit Yao, Livreur Moussa !
// - Mode Hardcore infaillible + Pause 100% étanche !
// ============================================================================
(function () {
    'use strict';

    const LABYRINTH_PATH = [
        { p: 0,   x: 13, y: 89, dir: 1 },
        { p: 18,  x: 38, y: 89, dir: 1 },
        { p: 36,  x: 76, y: 89, dir: 1 },
        { p: 45,  x: 84, y: 61, dir: -1 },
        { p: 66,  x: 24, y: 61, dir: -1 },
        { p: 75,  x: 17, y: 33, dir: 1 },
        { p: 92,  x: 80, y: 33, dir: 1 },
        { p: 100, x: 91, y: 26, dir: 1 }
    ];

    // 9 obstacles échelonnés en quinconce sur 3 couloirs
    const WALL_SLOTS_9 = [
        { id: 0, floor: 1, kind: 'bricks', x: 43, y: 89, startChefP: 18,   stopChefP: 20 },
        { id: 1, floor: 1, kind: 'wood',   x: 58, y: 89, startChefP: 24.5, stopChefP: 26.5 },
        { id: 2, floor: 1, kind: 'stone',  x: 73, y: 89, startChefP: 31,   stopChefP: 33 },
        { id: 3, floor: 2, kind: 'stone',  x: 70, y: 61, startChefP: 47.5, stopChefP: 49.5 },
        { id: 4, floor: 2, kind: 'bricks', x: 51, y: 61, startChefP: 54,   stopChefP: 56 },
        { id: 5, floor: 2, kind: 'wood',   x: 32, y: 61, startChefP: 60.5, stopChefP: 62.5 },
        { id: 6, floor: 3, kind: 'bricks', x: 32, y: 33, startChefP: 77,   stopChefP: 79 },
        { id: 7, floor: 3, kind: 'stone',  x: 52, y: 33, startChefP: 82.5, stopChefP: 84.5 },
        { id: 8, floor: 3, kind: 'gate',   x: 71, y: 33, startChefP: 87.5, stopChefP: 90 }
    ];

    // 6 obstacles (pour niveau découverte Niv. 3)
    const WALL_SLOTS_6 = [
        { id: 0, floor: 1, kind: 'bricks', x: 50, y: 89, startChefP: 21, stopChefP: 23.5 },
        { id: 1, floor: 1, kind: 'wood',   x: 71, y: 89, startChefP: 30, stopChefP: 33 },
        { id: 2, floor: 2, kind: 'stone',  x: 61, y: 61, startChefP: 49, stopChefP: 52 },
        { id: 3, floor: 2, kind: 'bricks', x: 34, y: 61, startChefP: 58, stopChefP: 61 },
        { id: 4, floor: 3, kind: 'wood',   x: 42, y: 33, startChefP: 79, stopChefP: 82 },
        { id: 5, floor: 3, kind: 'gate',   x: 69, y: 33, startChefP: 86, stopChefP: 89.5 }
    ];

    const PURSUER_VISUAL_LAG = {
        snake: 4.8,
        crocodile: 3.6,
        spider: 3.2,
        crab: 2.2,
        boulder: 2.4,
        wasp: 2.6,
        tornado: 2.0
    };

    const SPRITES = {
        chef: 'assets/sprites/chef_avatar_3d.png',
        companion: 'assets/sprites/companion_avatar_3d.png',
        mama: 'assets/sprites/mama_adjoua_3d.png',
        yao: 'assets/sprites/petit_yao_3d.png',
        moussa: 'assets/sprites/livreur_moussa_3d.png',
        snake: 'assets/sprites/snake_3d.png',
        spider: 'assets/sprites/spider_3d.png',
        crab: 'assets/sprites/crab_3d.png',
        boulder: 'assets/sprites/boulder_3d.png',
        crocodile: 'assets/sprites/crocodile_3d.png',
        wasp: 'assets/sprites/wasp_3d.png'
    };

    const BACKGROUNDS = {
        cave: 'assets/rescue_cave_bg.jpg',
        banco: 'assets/rescue_banco_bg.jpg',
        maquis: 'assets/rescue_maquis_bg.jpg'
    };

    // Campagne scénarisée complète Niv. 2 → 40 (inclut les 3 nouveaux modes TikTok dès le début + Tour de Côte d'Ivoire 31 → 40)
    const RESCUE_LEVELS = {
        2: {
            scenario: 'triple_chambers_oxygen',
            decor: 'cave',
            hero: 'chef',
            heroes: ['chef', 'mama', 'yao'],
            heroLabel: 'Le Trio',
            mode: 'triple_chambers_oxygen',
            pursuerType: 'snake',
            hazard: 'water',
            title: '🫧 3 CABINES O₂ : SAUVEZ CHEF, MAMA & YAO !',
            caughtMessage: "Un des 3 personnages a manqué d'air O₂ ! Casse vite les tuiles sous la cabine la plus immergée !",
            wallHp: [22, 24, 22], // 3 cabines (Gauche / Centre / Droite)
            waterRates: [2.25, 2.55, 2.35],
            airDrainRate: 4.0,
            hasCompanion: false,
            rewardPts: 600,
            bonusTime: 20,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        3: {
            scenario: 'labyrinth',
            decor: 'banco',
            hero: 'yao',
            heroLabel: 'Petit Yao',
            mode: 'banco_spider',
            pursuerType: 'spider',
            hazard: 'none',
            title: '🕷️ SAUVEZ PETIT YAO : ARAIGNÉE DU BANCO !',
            caughtMessage: "L'Araignée Géante de la Forêt du Banco a rattrapé Petit Yao ! Enchaîne vite les matchs !",
            wallHp: [5, 6, 6, 6, 6, 7], // 36 briques (découverte dynamique)
            speedPerSec: 0.68,
            hasCompanion: false,
            rewardPts: 450,
            bonusTime: 18,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        5: {
            scenario: 'labyrinth',
            decor: 'cave',
            hero: 'chef',
            heroLabel: 'Chef Koffi',
            mode: 'flood_snake',
            pursuerType: 'snake',
            hazard: 'water',
            title: '🐍 SAUVEZ LE CHEF : CRUE & PYTHON 3D !',
            caughtMessage: 'La crue et le Python 3D ont rattrapé le Chef ! Enchaîne les combos pour briser les 9 obstacles !',
            wallHp: [8, 9, 10, 10, 10, 10, 11, 11, 11], // 90 briques
            speedPerSec: 0.72,
            hasCompanion: false,
            rewardPts: 600,
            bonusTime: 20,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        7: {
            scenario: 'hanging_heart',
            decor: 'banco',
            hero: 'mama',
            heroLabel: 'Mama Adjoua',
            mode: 'hanging_heart',
            pursuerType: 'spider',
            hazard: 'water',
            title: '❤️ SECOUREZ MAMA ADJOUA : PONT SUSPENDU !',
            caughtMessage: "Mama Adjoua n'avait plus de force sur le pont ! Casse vite les rochers pour ouvrir la grille !",
            wallHp: [28, 30, 32], // 90 rochers physiques !
            drainPerSec: 2.05,
            hasCompanion: false,
            rewardPts: 650,
            bonusTime: 20,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        8: {
            scenario: 'balloon_spike',
            decor: 'cave',
            hero: 'mama',
            heroLabel: 'Mama Adjoua',
            mode: 'balloon_spike',
            pursuerType: 'boulder',
            hazard: 'none',
            title: '🎈 BALLON SOUS PRESSION : SAUVEZ MAMA !',
            caughtMessage: 'Le Ballon Géant a touché la pointe métallique ! Casse vite les tuiles pour faire baisser la pression !',
            wallHp: [28, 30, 30], // 88 blocs
            drainPerSec: 2.05,
            hasCompanion: false,
            rewardPts: 680,
            bonusTime: 20,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        9: {
            scenario: 'rockfall_lava',
            decor: 'maquis',
            hero: 'yao',
            heroLabel: 'Petit Yao',
            mode: 'rockfall_lava',
            pursuerType: 'boulder',
            hazard: 'lava',
            title: '🌋 FAITES TOMBER LES ROCHERS : SAUVEZ YAO !',
            caughtMessage: 'La lave du maquis a atteint le rebord de Petit Yao ! Évacue vite les rochers !',
            wallHp: [30, 32, 34], // 96 rochers physiques !
            risePerSec: 2.0,
            hasCompanion: false,
            rewardPts: 700,
            bonusTime: 20,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        10: {
            scenario: 'overhead_tunnel',
            decor: 'banco',
            hero: 'mama',
            heroLabel: 'Mama Adjoua',
            mode: 'overhead_tunnel',
            pursuerType: 'spider',
            hazard: 'none',
            title: '🕷️ DÉGAGEZ LE PASSAGE : TUNNEL ARAIGNÉE !',
            caughtMessage: "L'Araignée Géante est descendue du tunnel jusqu'à Mama Adjoua !",
            wallHp: [32, 34, 34], // 100 blocs
            crawlPerSec: 1.98,
            hasCompanion: false,
            rewardPts: 720,
            bonusTime: 20,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        12: {
            scenario: 'serpent_stair_crush',
            decor: 'banco',
            hero: 'moussa',
            heroLabel: 'Livreur Moussa',
            mode: 'serpent_stair_crush',
            pursuerType: 'snake',
            hazard: 'none',
            title: '🐍 PYTHON ARTICULÉ : GRIMPEZ L\'ESCALIER !',
            caughtMessage: 'Le Python Géant articulé a rattrapé Livreur Moussa en bas de l\'escalier !',
            wallHp: [30, 32, 34], // 96 blocs
            crawlPerSec: 2.05,
            hasCompanion: false,
            rewardPts: 720,
            bonusTime: 22,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        13: {
            scenario: 'hanging_heart',
            decor: 'cave',
            hero: 'yao',
            heroLabel: 'Petit Yao',
            mode: 'hanging_heart',
            pursuerType: 'crocodile',
            hazard: 'water',
            title: '❤️ SECOUREZ PETIT YAO : GOUFFRE DE LA LAGUNE !',
            caughtMessage: "Petit Yao a lâché prise ! Casse plus vite les blocs pour ouvrir la grille !",
            wallHp: [34, 36, 36], // 106 rochers physiques !
            drainPerSec: 2.08,
            hasCompanion: false,
            rewardPts: 700,
            bonusTime: 22,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        14: {
            scenario: 'rockfall_lava',
            decor: 'maquis',
            hero: 'chef',
            heroLabel: 'Chef Koffi',
            mode: 'rockfall_lava',
            pursuerType: 'boulder',
            hazard: 'lava',
            title: '🌋 MAQUIS EN FEU : LIBÉREZ CHEF KOFFI !',
            caughtMessage: 'Les flammes du maquis ont submergé le rebord du Chef !',
            wallHp: [36, 36, 38], // 110 rochers physiques !
            risePerSec: 2.10,
            hasCompanion: false,
            rewardPts: 720,
            bonusTime: 22,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        17: {
            scenario: 'labyrinth',
            decor: 'cave',
            hero: 'chef',
            companion: 'companion',
            heroLabel: 'Chef & Aya',
            mode: 'flood_crab',
            pursuerType: 'crab',
            hazard: 'water',
            title: '🦀 SAUVEZ LE DUO : MARÉE & CRABE 3D !',
            caughtMessage: 'La marée et le Crabe Géant 3D ont rattrapé le Chef et son apprentie !',
            wallHp: [11, 12, 12, 12, 13, 13, 13, 14, 14], // 114 briques
            speedPerSec: 0.86,
            hasCompanion: true,
            rewardPts: 750,
            bonusTime: 22,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        18: {
            scenario: 'overhead_tunnel',
            decor: 'banco',
            hero: 'mama',
            companion: 'yao',
            heroLabel: 'Mama & Yao',
            mode: 'overhead_tunnel',
            pursuerType: 'spider',
            hazard: 'none',
            title: '🕷️ TUNNEL DU BANCO : SAUVEZ MAMA & YAO !',
            caughtMessage: "L'Araignée Géante a atteint Mama Adjoua et Petit Yao dans le tunnel !",
            wallHp: [36, 38, 38], // 112 blocs
            crawlPerSec: 2.12,
            hasCompanion: true,
            rewardPts: 780,
            bonusTime: 22,
            bonusMoves: 3,
            bonusSpecials: 2
        },
        19: {
            scenario: 'rockfall_lava',
            decor: 'maquis',
            hero: 'moussa',
            heroLabel: 'Livreur Moussa',
            mode: 'rockfall_lava',
            pursuerType: 'boulder',
            hazard: 'lava',
            title: '🌋 CHUTE DE ROCHERS : SAUVEZ MOUSSA !',
            caughtMessage: 'La lave a englouti le passage de Livreur Moussa !',
            wallHp: [38, 38, 40], // 116 rochers physiques !
            risePerSec: 2.15,
            hasCompanion: false,
            rewardPts: 780,
            bonusTime: 22,
            bonusMoves: 3,
            bonusSpecials: 3
        },
        20: {
            scenario: 'overhead_tunnel',
            decor: 'cave',
            hero: 'chef',
            companion: 'companion',
            heroLabel: 'Chef & Aya',
            mode: 'overhead_tunnel',
            pursuerType: 'snake',
            hazard: 'none',
            title: '🐍 TUNNEL DU PYTHON GÉANT : DÉGAGEZ !',
            caughtMessage: 'Le Python Géant 3D a débouché du conduit sur le Chef et Aya !',
            wallHp: [38, 40, 40], // 118 blocs
            crawlPerSec: 2.18,
            hasCompanion: true,
            rewardPts: 820,
            bonusTime: 24,
            bonusMoves: 3,
            bonusSpecials: 3
        },
        21: {
            scenario: 'labyrinth',
            decor: 'banco',
            hero: 'chef',
            companion: 'companion',
            heroLabel: 'Chef & Aya',
            mode: 'wasp_swarm',
            pursuerType: 'wasp',
            hazard: 'none',
            title: '🐝 SAUVEZ LE DUO : GUÊPE GÉANTE 3D !',
            caughtMessage: 'La Guêpe Géante 3D a rattrapé le duo dans la forêt !',
            wallHp: [12, 13, 13, 13, 14, 14, 14, 14, 15], // 122 briques
            speedPerSec: 0.90,
            hasCompanion: true,
            rewardPts: 820,
            bonusTime: 22,
            bonusMoves: 3,
            bonusSpecials: 3
        },
        24: {
            scenario: 'hanging_heart',
            decor: 'banco',
            hero: 'mama',
            companion: 'moussa',
            heroLabel: 'Mama & Moussa',
            mode: 'hanging_heart',
            pursuerType: 'spider',
            hazard: 'water',
            title: '❤️ PONT DU BANCO : SAUVEZ MAMA & MOUSSA !',
            caughtMessage: "L'endurance de Mama Adjoua et Moussa est tombée à zéro sur le pont !",
            wallHp: [40, 42, 42], // 124 rochers physiques !
            drainPerSec: 2.22,
            hasCompanion: true,
            rewardPts: 850,
            bonusTime: 24,
            bonusMoves: 3,
            bonusSpecials: 3
        },
        25: {
            scenario: 'labyrinth',
            decor: 'maquis',
            hero: 'chef',
            companion: 'mama',
            heroLabel: 'Chef & Mama',
            mode: 'lava_snake',
            pursuerType: 'snake',
            hazard: 'lava',
            title: '🔥 MAQUIS EN FEU : LAVE & SERPENT DE FEU !',
            caughtMessage: 'La coulée de lave et le Serpent de Feu ont englouti le Chef et Mama Adjoua !',
            wallHp: [13, 14, 14, 14, 14, 15, 15, 15, 16], // 130 briques
            speedPerSec: 0.94,
            hasCompanion: true,
            rewardPts: 880,
            bonusTime: 24,
            bonusMoves: 3,
            bonusSpecials: 3
        },
        26: {
            scenario: 'labyrinth',
            decor: 'cave',
            hero: 'chef',
            companion: 'moussa',
            heroLabel: 'Chef & Moussa',
            mode: 'tornado_electric',
            pursuerType: 'tornado',
            hazard: 'none',
            title: '⚡ SAUVEZ LE DUO : TORNADE ÉLECTRIQUE !',
            caughtMessage: 'La Tornade Électrique 3D a aspiré le duo avant la sortie !',
            wallHp: [14, 14, 15, 15, 15, 15, 16, 16, 16], // 136 briques
            speedPerSec: 0.98,
            hasCompanion: true,
            rewardPts: 920,
            bonusTime: 24,
            bonusMoves: 3,
            bonusSpecials: 3
        },
        27: {
            scenario: 'overhead_tunnel',
            decor: 'cave',
            hero: 'moussa',
            companion: 'yao',
            heroLabel: 'Moussa & Yao',
            mode: 'overhead_tunnel',
            pursuerType: 'crocodile',
            hazard: 'water',
            title: '🐊 TUNNEL DU CROCODILE : SAUVEZ MOUSSA & YAO !',
            caughtMessage: 'Le Crocodile Géant a surgi du tunnel sur Moussa et Petit Yao !',
            wallHp: [42, 42, 44], // 128 blocs + crue lagune !
            crawlPerSec: 2.26,
            hasCompanion: true,
            rewardPts: 950,
            bonusTime: 24,
            bonusMoves: 4,
            bonusSpecials: 3
        },
        29: {
            scenario: 'labyrinth',
            decor: 'cave',
            hero: 'chef',
            companion: 'companion',
            heroLabel: 'Chef & Aya',
            mode: 'tsunami_snake',
            pursuerType: 'snake',
            hazard: 'water',
            title: '🌊 SAUVEZ LE DUO : TSUNAMI & PYTHON ROYAL !',
            caughtMessage: 'Le Tsunami et le Python Royal ont rattrapé le duo juste avant la sortie !',
            wallHp: [15, 15, 16, 16, 16, 16, 17, 17, 17], // 145 briques
            speedPerSec: 1.04,
            hasCompanion: true,
            rewardPts: 1050,
            bonusTime: 25,
            bonusMoves: 4,
            bonusSpecials: 3
        },
        31: {
            scenario: 'triple_chambers_oxygen',
            decor: 'cave',
            hero: 'chef',
            heroes: ['chef', 'mama', 'yao'],
            heroLabel: 'Le Trio de Bassam',
            mode: 'triple_chambers_oxygen',
            pursuerType: 'snake',
            hazard: 'water',
            title: '🫧 GRAND-BASSAM : 3 CABINES SOUS LES EAUX !',
            caughtMessage: "Un membre du trio a manqué d'air O₂ à Grand-Bassam ! Casse vite les colonnes correspondantes !",
            wallHp: [32, 34, 32],
            waterRates: [2.45, 2.75, 2.55],
            airDrainRate: 4.5,
            hasCompanion: false,
            rewardPts: 1100,
            bonusTime: 24,
            bonusMoves: 4,
            bonusSpecials: 3
        },
        32: {
            scenario: 'balloon_spike',
            decor: 'banco',
            hero: 'mama',
            heroLabel: 'Mama Adjoua',
            mode: 'balloon_spike',
            pursuerType: 'boulder',
            hazard: 'none',
            title: '🎈 ASSINIE : BALLON GÉANT & POINTE !',
            caughtMessage: 'Le Ballon Géant a éclaté sur la pointe à Assinie !',
            wallHp: [32, 34, 34],
            drainPerSec: 2.25,
            hasCompanion: false,
            rewardPts: 1150,
            bonusTime: 24,
            bonusMoves: 4,
            bonusSpecials: 3
        },
        33: {
            scenario: 'serpent_stair_crush',
            decor: 'banco',
            hero: 'moussa',
            heroLabel: 'Livreur Moussa',
            mode: 'serpent_stair_crush',
            pursuerType: 'snake',
            hazard: 'none',
            title: '🐍 JACQUEVILLE : PYTHON ARTICULÉ EN S !',
            caughtMessage: 'Le Python Géant a surgi du conduit sur Moussa !',
            wallHp: [34, 34, 36],
            crawlPerSec: 2.25,
            hasCompanion: false,
            rewardPts: 1180,
            bonusTime: 24,
            bonusMoves: 4,
            bonusSpecials: 3
        },
        35: {
            scenario: 'triple_chambers_oxygen',
            decor: 'maquis',
            hero: 'chef',
            heroes: ['chef', 'companion', 'moussa'],
            heroLabel: 'Chef, Aya & Moussa',
            mode: 'triple_chambers_oxygen',
            pursuerType: 'crocodile',
            hazard: 'water',
            title: '🫧 BOUAKÉ : CRUE RAPIDE — 3 CABINES O₂ !',
            caughtMessage: "L'oxygène O₂ d'un des 3 héros est tombé à 0 % !",
            wallHp: [38, 38, 38],
            waterRates: [2.75, 3.0, 2.85],
            airDrainRate: 4.9,
            hasCompanion: false,
            rewardPts: 1250,
            bonusTime: 25,
            bonusMoves: 4,
            bonusSpecials: 3
        },
        36: {
            scenario: 'balloon_spike',
            decor: 'maquis',
            hero: 'yao',
            heroLabel: 'Petit Yao',
            mode: 'balloon_spike',
            pursuerType: 'boulder',
            hazard: 'none',
            title: '🎈 KORHOGO : BALLON DE PIMENT GÉANT !',
            caughtMessage: 'Le Ballon de Piment a touché la pointe à Korhogo !',
            wallHp: [36, 38, 38],
            drainPerSec: 2.35,
            hasCompanion: false,
            rewardPts: 1300,
            bonusTime: 25,
            bonusMoves: 4,
            bonusSpecials: 3
        },
        37: {
            scenario: 'serpent_stair_crush',
            decor: 'cave',
            hero: 'chef',
            heroLabel: 'Chef Koffi',
            mode: 'serpent_stair_crush',
            pursuerType: 'snake',
            hazard: 'none',
            title: '🐍 MAN : PYTHON ROYAL DES CASCADES !',
            caughtMessage: 'Le Python Royal des Cascades a rattrapé Chef Koffi !',
            wallHp: [38, 38, 40],
            crawlPerSec: 2.38,
            hasCompanion: false,
            rewardPts: 1350,
            bonusTime: 25,
            bonusMoves: 4,
            bonusSpecials: 3
        },
        38: {
            scenario: 'triple_chambers_oxygen',
            decor: 'cave',
            hero: 'mama',
            heroes: ['mama', 'yao', 'moussa'],
            heroLabel: 'Mama, Yao & Moussa',
            mode: 'triple_chambers_oxygen',
            pursuerType: 'crocodile',
            hazard: 'water',
            title: '🫧 SAN-PÉDRO : MARÉE HAUTE — 3 CABINES !',
            caughtMessage: "Un des 3 naufragés a perdu tout son air O₂ à San-Pédro !",
            wallHp: [42, 42, 42],
            waterRates: [2.95, 3.25, 3.05],
            airDrainRate: 5.2,
            hasCompanion: false,
            rewardPts: 1400,
            bonusTime: 25,
            bonusMoves: 4,
            bonusSpecials: 3
        },
        40: {
            scenario: 'triple_chambers_oxygen',
            decor: 'cave',
            hero: 'chef',
            heroes: ['chef', 'mama', 'yao'],
            heroLabel: 'Le Trio Légendaire',
            mode: 'triple_chambers_oxygen',
            pursuerType: 'snake',
            hazard: 'water',
            title: '👑 GRAND-LAHOU : FINAL DES 3 CABINES O₂ !',
            caughtMessage: "L'océan a submergé une des 3 cabines finales ! Enchaîne les Super-Combos !",
            wallHp: [46, 46, 46],
            waterRates: [3.15, 3.45, 3.25],
            airDrainRate: 5.5,
            hasCompanion: false,
            rewardPts: 2000,
            bonusTime: 28,
            bonusMoves: 5,
            bonusSpecials: 4
        }
    };

    const CATCH_GAP_P = 3.0;
    const DANGER_WARN_GAP_P = 14;
    const DANGER_PANIC_GAP_P = 8;
    const CHEF_RUN_SPEED = 29;

    let stageEl = null;
    let dom = null;
    let physicsScene = null;
    let chefRig = null;
    let compRig = null;
    let pursuerRig = null;
    let rafId = null;
    let lastFrameTs = 0;
    let state = null;
    let api = null;

    function isCorridorLevel() { return false; }
    function isCorridorCell() { return false; }
    function isRescueLevel(lvl) { return Boolean(RESCUE_LEVELS[lvl]); }

    function getSlotsForState() {
        if (!state) return WALL_SLOTS_9;
        return state.cfg.wallHp.length === 6 ? WALL_SLOTS_6 : WALL_SLOTS_9;
    }

    function stopAnimationLoop() {
        if (rafId !== null) {
            if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
            else clearTimeout(rafId);
            rafId = null;
        }
        lastFrameTs = 0;
    }

    function cleanup() {
        stopAnimationLoop();
        if (physicsScene) { physicsScene.destroy(); physicsScene = null; }
        if (chefRig) { chefRig.destroy(); chefRig = null; }
        if (compRig) { compRig.destroy(); compRig = null; }
        if (pursuerRig) { pursuerRig.destroy(); pursuerRig = null; }
        if (stageEl && stageEl.parentNode) stageEl.remove();
        document.querySelectorAll('.rescue-energy-comet, .rescue-brick-debris').forEach(el => el.remove());
        stageEl = null;
        dom = null;
        state = null;
    }

    function samplePath(progress) {
        const clamped = Math.max(0, Math.min(100, progress));
        for (let i = 0; i < LABYRINTH_PATH.length - 1; i++) {
            const a = LABYRINTH_PATH[i];
            const b = LABYRINTH_PATH[i + 1];
            if (clamped >= a.p && clamped <= b.p) {
                const span = Math.max(0.001, b.p - a.p);
                const t = (clamped - a.p) / span;
                const dy = b.y - a.y;
                return { x: a.x + (b.x - a.x) * t, y: a.y + dy * t, dir: b.dir, isStairs: Math.abs(dy) > 4 };
            }
        }
        const last = LABYRINTH_PATH[LABYRINTH_PATH.length - 1];
        return { x: last.x, y: last.y, dir: last.dir, isStairs: false };
    }

    function getActiveWallIndex() {
        if (!state) return -1;
        return state.walls.findIndex(hp => hp > 0);
    }

    function getTotalBricksLeft() {
        if (!state) return 0;
        return state.walls.reduce((sum, hp) => sum + Math.max(0, hp), 0);
    }

    function getRemainingObstaclesCount() {
        if (!state) return 0;
        return state.walls.filter(hp => hp > 0).length;
    }

    function computeTargetChefP() {
        if (!state) return 18;
        if (state.saved || state.escaping) return 99;
        const activeIdx = getActiveWallIndex();
        if (activeIdx === -1) return 99;
        const slots = getSlotsForState();
        const slot = slots[activeIdx] || slots[slots.length - 1];
        const maxHp = Math.max(1, state.cfg.wallHp[activeIdx]);
        const ratio = Math.max(0, Math.min(1, (maxHp - state.walls[activeIdx]) / maxHp));
        return slot.startChefP + ratio * (slot.stopChefP - slot.startChefP);
    }

    function buildWallStackHtml(wallIdx, hp, maxHp) {
        if (hp <= 0) return '';
        const slots = getSlotsForState();
        const slot = slots[wallIdx];
        if (!slot) return '';
        const ratio = hp / Math.max(1, maxHp);
        const rows = Math.max(1, Math.min(4, Math.ceil(ratio * 4)));
        const crackedClass = ratio <= 0.45 ? ' is-cracked' : '';
        const activeClass = wallIdx === getActiveWallIndex() ? ' is-active-wall' : '';

        let inner = '';
        if (slot.kind === 'wood') {
            for (let r = 0; r < rows; r++) inner += '<div class="labyrinth-wood-plank"><span></span><span></span></div>';
        } else if (slot.kind === 'stone') {
            for (let r = 0; r < rows; r++) inner += '<div class="labyrinth-brick-row"><span class="labyrinth-stone-block"></span><span class="labyrinth-stone-block"></span></div>';
        } else if (slot.kind === 'gate') {
            inner = '<div class="labyrinth-gate-bars"><span></span><span></span><span></span><em class="labyrinth-gate-lock">🔒</em></div>';
        } else {
            const colors = ['b-red', 'b-gold', 'b-blue', 'b-purple'];
            for (let r = 0; r < rows; r++) {
                const c1 = colors[(wallIdx + r) % colors.length];
                const c2 = colors[(wallIdx + r + 2) % colors.length];
                inner += `<div class="labyrinth-brick-row"><span class="labyrinth-brick ${c1}"></span><span class="labyrinth-brick ${c2}"></span></div>`;
            }
        }

        return `
            <div class="labyrinth-brick-wall wall-kind-${slot.kind}${crackedClass}${activeClass}" data-wall-idx="${wallIdx}" style="left:${slot.x}%; top:${slot.y}%;">
                <div class="labyrinth-wall-badge">${hp}</div>
                ${inner}
            </div>
        `;
    }

    function buildHazardHtml(hazard) {
        if (hazard !== 'water' && hazard !== 'lava') return '';
        const isLava = hazard === 'lava';
        const crestColor = isLava ? '#FEF08A' : '#E0F2FE';
        const bodyClass = isLava ? 'rescue-cave-lava' : 'rescue-cave-water';
        return `
            <div class="${bodyClass}" id="rescue-cave-hazard">
                <svg class="hazard-wave-crest" viewBox="0 0 120 14" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M0,7 Q15,1 30,7 T60,7 T90,7 T120,7 L120,14 L0,14 Z" fill="${crestColor}" fill-opacity="0.88"></path>
                </svg>
            </div>
        `;
    }

    function buildPursuerInnerHtml(cfg) {
        if (cfg.pursuerType === 'tornado') {
            return `
                <div class="actor-shadow actor-shadow-tornado"></div>
                <div class="rescue-tornado-vortex" aria-label="Tornade électrique 3D">
                    <span class="tornado-ring r1"></span>
                    <span class="tornado-ring r2"></span>
                    <span class="tornado-ring r3"></span>
                    <span class="tornado-ring r4"></span>
                    <span class="tornado-spark">⚡</span>
                </div>
            `;
        }
        const spriteSrc = SPRITES[cfg.pursuerType] || SPRITES.snake;
        return `
            <div class="actor-shadow actor-shadow-${cfg.pursuerType}"></div>
            <img src="${spriteSrc}" alt="Poursuivant 3D" draggable="false">
        `;
    }

    function buildTrapSceneHtml(cfg) {
        const bgUrl = BACKGROUNDS[cfg.decor] || BACKGROUNDS.cave;
        const heroSrc = SPRITES[cfg.hero] || SPRITES.chef;
        const compSrc = cfg.hasCompanion ? (SPRITES[cfg.companion || 'companion'] || SPRITES.companion) : null;
        const predSrc = SPRITES[cfg.pursuerType] || SPRITES.snake;
        const hasRig = Boolean(window.DabaliRig && typeof window.DabaliRig.createDomRig === 'function');
        const heroVisual = hasRig ? '' : `<img src="${heroSrc}" alt="${cfg.heroLabel}" draggable="false">`;
        const compVisual = hasRig ? '' : `<img src="${compSrc}" alt="Compagnon 3D" draggable="false">`;

        if (cfg.scenario === 'triple_chambers_oxygen') {
            return `
                <div class="triple-chambers-hud" id="triple-chambers-hud">
                    <div class="chamber-hud-slot" id="chamber-hud-0">
                        <span class="chamber-o2-pill" id="chamber-o2-0">🫧 100%</span>
                        <span class="chamber-hp-pill" id="chamber-hp-0">🪨 ${cfg.wallHp[0]}</span>
                    </div>
                    <div class="chamber-hud-slot" id="chamber-hud-1">
                        <span class="chamber-o2-pill" id="chamber-o2-1">🫧 100%</span>
                        <span class="chamber-hp-pill" id="chamber-hp-1">🪨 ${cfg.wallHp[1]}</span>
                    </div>
                    <div class="chamber-hud-slot" id="chamber-hud-2">
                        <span class="chamber-o2-pill" id="chamber-o2-2">🫧 100%</span>
                        <span class="chamber-hp-pill" id="chamber-hp-2">🪨 ${cfg.wallHp[2]}</span>
                    </div>
                </div>
                <div class="cave-danger-vignette" id="rescue-danger-vignette"></div>
            `;
        }

        if (cfg.scenario === 'balloon_spike' || cfg.scenario === 'serpent_stair_crush') {
            return `
                <div class="trap-corner-badge" id="trap-rock-badge">🪨 ${getTotalBricksLeft()}</div>
                <div class="rescue-cave-exit">SORTIE ➔</div>
                <div class="cave-danger-vignette" id="rescue-danger-vignette"></div>
            `;
        }

        if (cfg.scenario === 'rockfall_lava') {
            return `
                <div class="rescue-cave-bg" style="background-image:url('${bgUrl}');"></div>
                <div class="trap-ledge"></div>
                <div class="trap-rock-chamber trap-rock-physics-frame" id="trap-rock-chamber">
                    <span class="trap-rock-badge" id="trap-rock-badge">🪨 ${getTotalBricksLeft()}</span>
                </div>
                <div class="rescue-cave-exit">SORTIE ➔</div>
                <div class="trap-hero-wrap trap-hero-ledge ${hasRig ? 'has-rig-canvas' : ''}" id="rescue-chef">
                    <div class="chef-emotion-bubble" id="rescue-chef-emotion"></div>
                    <div class="trap-hero-shadow"></div>
                    ${heroVisual}
                </div>
                <div class="cave-danger-vignette" id="rescue-danger-vignette"></div>
            `;
        }

        if (cfg.scenario === 'hanging_heart') {
            return `
                <div class="rescue-cave-bg" style="background-image:url('${bgUrl}');"></div>
                <!-- Jauge Cœur ❤️ calée proprement dans le coin haut-gauche sans JAMAIS masquer Mama Adjoua ! -->
                <div class="trap-heart-corner" id="trap-heart-meter">
                    <div class="trap-heart-ring-mini" id="trap-heart-ring" style="--heart-pct:100%;">
                        <span class="trap-heart-icon">❤️</span>
                    </div>
                    <span class="trap-heart-val-pill" id="trap-heart-val">100%</span>
                </div>
                <div class="trap-locked-gate" id="trap-locked-gate">
                    <span>🔒</span>
                    <em id="trap-rock-badge">${getTotalBricksLeft()}</em>
                </div>
                <div class="trap-hero-wrap trap-hero-hanging ${hasRig ? 'has-rig-canvas' : ''}" id="rescue-chef">
                    <div class="chef-emotion-bubble" id="rescue-chef-emotion"></div>
                    <div class="trap-hero-shadow"></div>
                    ${heroVisual}
                </div>
                ${compSrc ? `<div class="trap-hero-wrap trap-comp-hanging ${hasRig ? 'has-rig-canvas' : ''}" id="rescue-companion"><div class="trap-hero-shadow"></div>${compVisual}</div>` : ''}
                <div class="cave-danger-vignette" id="rescue-danger-vignette"></div>
            `;
        }

        // 'overhead_tunnel' (Captures 2 & 3 : tunnel courbé en haut + prédateur 3D + pierres physiques Canvas)
        return `
            <div class="rescue-cave-bg" style="background-image:url('${bgUrl}');"></div>
            <div class="trap-overhead-conduit">
                <div class="trap-conduit-predator" id="rescue-pursuer">
                    <img src="${predSrc}" alt="Prédateur 3D" draggable="false">
                </div>
            </div>
            <div class="trap-rock-wall-side trap-rock-physics-frame" id="trap-rock-chamber">
                <span class="trap-rock-badge" id="trap-rock-badge">🪨 ${getTotalBricksLeft()}</span>
            </div>
            <div class="rescue-cave-exit">SORTIE ➔</div>
            <div class="trap-hero-wrap trap-hero-tunnel ${hasRig ? 'has-rig-canvas' : ''}" id="rescue-chef">
                <div class="chef-emotion-bubble" id="rescue-chef-emotion"></div>
                <div class="trap-hero-shadow"></div>
                ${heroVisual}
            </div>
            ${compSrc ? `<div class="trap-hero-wrap trap-comp-tunnel ${hasRig ? 'has-rig-canvas' : ''}" id="rescue-companion"><div class="trap-hero-shadow"></div>${compVisual}</div>` : ''}
            <div class="cave-danger-vignette" id="rescue-danger-vignette"></div>
        `;
    }

    function ensureStageDom() {
        if (!state) return;
        const board = document.getElementById('game-board');
        if (!board || !board.parentNode) return;

        if (!stageEl || !stageEl.isConnected) {
            const cfg = state.cfg;
            const bgUrl = BACKGROUNDS[cfg.decor] || BACKGROUNDS.cave;
            const heroSrc = SPRITES[cfg.hero] || SPRITES.chef;
            const compSrc = cfg.hasCompanion ? (SPRITES[cfg.companion || 'companion'] || SPRITES.companion) : null;

            stageEl = document.createElement('div');
            stageEl.id = 'rescue-diorama-stage';
            stageEl.className = `rescue-diorama-stage rescue-mode-${cfg.mode} rescue-scenario-${cfg.scenario || 'labyrinth'} pursuer-type-${cfg.pursuerType}`;

            const counterInitial = cfg.scenario === 'labyrinth'
                ? `🧱 ${getRemainingObstaclesCount()}/${state.walls.length} • ${getTotalBricksLeft()}`
                : `🪨 ${getTotalBricksLeft()} blocs`;

            const hasRig = Boolean(window.DabaliRig && typeof window.DabaliRig.createDomRig === 'function');
            const viewportInner = cfg.scenario === 'labyrinth'
                ? `
                    <div class="rescue-cave-bg" style="background-image:url('${bgUrl}');"></div>
                    ${buildHazardHtml(cfg.hazard)}
                    <div class="rescue-cave-walls" id="rescue-cave-walls"></div>
                    <div class="rescue-dust-layer" id="rescue-dust-layer"></div>
                    <div class="rescue-cave-exit">SORTIE ➔</div>
                    <div class="rescue-actor rescue-pursuer pursuer-${cfg.pursuerType}" id="rescue-pursuer">
                        ${buildPursuerInnerHtml(cfg)}
                    </div>
                    ${compSrc ? `
                        <div class="rescue-actor rescue-companion ${hasRig ? 'has-rig-canvas' : ''}" id="rescue-companion">
                            <div class="actor-shadow"></div>
                            ${hasRig ? '' : `<img src="${compSrc}" alt="Compagnon 3D" draggable="false">`}
                        </div>
                    ` : ''}
                    <div class="rescue-actor rescue-chef ${hasRig ? 'has-rig-canvas' : ''}" id="rescue-chef">
                        <div class="chef-emotion-bubble" id="rescue-chef-emotion"></div>
                        <div class="actor-shadow"></div>
                        ${hasRig ? '' : `<img src="${heroSrc}" alt="${cfg.heroLabel || 'Chef 3D'}" draggable="false">`}
                    </div>
                    <div class="cave-danger-vignette" id="rescue-danger-vignette"></div>
                `
                : buildTrapSceneHtml(cfg);

            stageEl.innerHTML = `
                <div class="rescue-diorama-header">
                    <span class="rescue-title-pill" id="rescue-hdr-title">${cfg.title}</span>
                    <span class="rescue-counter" id="rescue-hdr-count">${counterInitial}</span>
                </div>
                <div class="rescue-cave-viewport" id="rescue-cave-viewport">
                    ${viewportInner}
                </div>
            `;
            board.parentNode.insertBefore(stageEl, board);

            dom = {
                hdrTitle: stageEl.querySelector('#rescue-hdr-title'),
                hdrCount: stageEl.querySelector('#rescue-hdr-count'),
                viewport: stageEl.querySelector('#rescue-cave-viewport'),
                walls: stageEl.querySelector('#rescue-cave-walls'),
                dustLayer: stageEl.querySelector('#rescue-dust-layer'),
                hazard: stageEl.querySelector('#rescue-cave-hazard'),
                pursuer: stageEl.querySelector('#rescue-pursuer'),
                companion: stageEl.querySelector('#rescue-companion'),
                chef: stageEl.querySelector('#rescue-chef'),
                emotion: stageEl.querySelector('#rescue-chef-emotion'),
                vignette: stageEl.querySelector('#rescue-danger-vignette'),
                trapDangerBar: stageEl.querySelector('#trap-danger-bar'),
                trapRockFill: stageEl.querySelector('#trap-rock-fill'),
                trapRockBadge: stageEl.querySelector('#trap-rock-badge'),
                trapHeartRing: stageEl.querySelector('#trap-heart-ring'),
                trapHeartVal: stageEl.querySelector('#trap-heart-val'),
                trapGate: stageEl.querySelector('#trap-locked-gate'),
                chamberO2: [0, 1, 2].map(i => stageEl.querySelector(`#chamber-o2-${i}`)),
                chamberHp: [0, 1, 2].map(i => stageEl.querySelector(`#chamber-hp-${i}`))
            };

            // Précharger les vrais modèles 3D WebGL (.glb) de cette scène !
            if (window.DabaliGLB3D && typeof window.DabaliGLB3D.preloadKeys === 'function') {
                const toPreload = [cfg.hero || 'chef'];
                if (cfg.companion) toPreload.push(cfg.companion);
                if (Array.isArray(cfg.heroes)) toPreload.push(...cfg.heroes);
                if (cfg.pursuerType && window.DabaliGLB3D.MODEL_PATHS[cfg.pursuerType]) toPreload.push(cfg.pursuerType);
                window.DabaliGLB3D.preloadKeys(toPreload);
            }

            // Brancher les VRAIS personnages & créatures 3D WebGL (.glb) dans TOUT le jeu !
            if (window.DabaliRig && typeof window.DabaliRig.createDomRig === 'function') {
                if (dom.chef) chefRig = window.DabaliRig.createDomRig(dom.chef, cfg.hero || 'chef', { width: 84, height: 96 });
                if (dom.companion) compRig = window.DabaliRig.createDomRig(dom.companion, cfg.companion || 'companion', { width: 74, height: 86 });
                if (dom.pursuer && window.DabaliGLB3D && window.DabaliGLB3D.MODEL_PATHS[cfg.pursuerType]) {
                    const oldImg = dom.pursuer.querySelector('img');
                    if (oldImg) oldImg.style.display = 'none';
                    pursuerRig = window.DabaliRig.createDomRig(dom.pursuer, cfg.pursuerType, { width: 88, height: 84 });
                }
            }

            // Brancher le vrai Moteur Physique Canvas 2D 60 FPS selon le scénario !
            if (dom.viewport && window.DabaliPhysicsDiorama) {
                if (cfg.scenario === 'triple_chambers_oxygen' && typeof window.DabaliPhysicsDiorama.createTripleChambersScene === 'function') {
                    physicsScene = window.DabaliPhysicsDiorama.createTripleChambersScene(dom.viewport, cfg.heroes || ['chef', 'mama', 'yao']);
                } else if (cfg.scenario === 'balloon_spike' && typeof window.DabaliPhysicsDiorama.createBalloonSpikeScene === 'function') {
                    physicsScene = window.DabaliPhysicsDiorama.createBalloonSpikeScene(dom.viewport, cfg.hero || 'mama');
                } else if (cfg.scenario === 'serpent_stair_crush' && typeof window.DabaliPhysicsDiorama.createSerpentStairScene === 'function') {
                    physicsScene = window.DabaliPhysicsDiorama.createSerpentStairScene(dom.viewport, cfg.hero || 'moussa');
                } else if (cfg.scenario !== 'labyrinth' && typeof window.DabaliPhysicsDiorama.createTrapScene === 'function') {
                    physicsScene = window.DabaliPhysicsDiorama.createTrapScene(dom.viewport, cfg.scenario, cfg.hazard || 'none');
                }
            }
        }
    }

    function renderWallsAndCounter() {
        if (!state || !dom) return;
        const bricksLeft = getTotalBricksLeft();
        const obsLeft = getRemainingObstaclesCount();
        const totalMax = state.cfg.wallHp.reduce((a, b) => a + b, 0);

        if (dom.hdrCount) {
            if (state.saved || state.escaping) {
                dom.hdrCount.textContent = 'SORTIE 🏆';
            } else if (state.cfg.scenario === 'triple_chambers_oxygen' && state.chambers) {
                const rescued = state.chambers.filter(c => c.saved).length;
                dom.hdrCount.textContent = `🫧 ${rescued}/3 sauvés • ${bricksLeft}`;
            } else if (state.cfg.scenario === 'labyrinth') {
                dom.hdrCount.textContent = `🧱 ${obsLeft}/${state.walls.length} • ${bricksLeft}`;
            } else {
                dom.hdrCount.textContent = `🪨 ${bricksLeft} blocs`;
            }
        }

        if (state.cfg.scenario === 'labyrinth' && dom.walls) {
            let html = '';
            for (let i = 0; i < state.walls.length; i++) {
                html += buildWallStackHtml(i, state.walls[i], state.cfg.wallHp[i]);
            }
            dom.walls.innerHTML = html;
        } else {
            const ratio01 = bricksLeft / Math.max(1, totalMax);
            if (dom.trapRockBadge) dom.trapRockBadge.textContent = state.cfg.scenario === 'hanging_heart' ? String(bricksLeft) : `🪨 ${bricksLeft}`;
            if (dom.trapGate && bricksLeft <= 0) dom.trapGate.classList.add('is-unlocked');
            if (physicsScene) {
                physicsScene.syncRemainingRatio(ratio01);
                physicsScene.triggerImpactBurst(state.cfg.scenario === 'hanging_heart' ? 0.34 : 0.6, 0.45, '#FDE047');
            }
        }
    }

    function spawnDustPuff(xPct, yPct, kind = 'chef') {
        if (!dom || !dom.dustLayer) return;
        if (document.body && document.body.classList.contains('eco-gpu-mode')) return;
        const puff = document.createElement('span');
        puff.className = `chef-dust-puff dust-${kind}`;
        puff.style.left = `${xPct.toFixed(1)}%`;
        puff.style.top = `${(yPct - 1.5).toFixed(1)}%`;
        dom.dustLayer.appendChild(puff);
        setTimeout(() => { if (puff.parentNode) puff.remove(); }, 420);
    }

    function syncTrapFrame() {
        if (!state || !dom || !stageEl) return;
        const sc = state.cfg.scenario;
        const t = state.elapsedSec || 0;
        const danger = state.trapDangerPct; // 0 -> 100 (100 = défaite !)
        const isWarn = !state.saved && !state.caught && danger >= 62;
        const isPanic = !state.saved && !state.caught && danger >= 80;

        stageEl.classList.toggle('rescue-saved', state.saved);
        stageEl.classList.toggle('rescue-caught', state.caught);
        stageEl.classList.toggle('rescue-danger-high', isWarn);
        stageEl.classList.toggle('rescue-danger-critical', isPanic);

        if (dom.hdrTitle) {
            let desired = state.cfg.title;
            if (state.saved) desired = `👑 ${state.cfg.heroLabel.toUpperCase()} SAUVÉ ! +${state.cfg.bonusTime}s • +${state.cfg.bonusMoves} COUPS ⚡`;
            else if (state.caught) desired = `😱 ${state.cfg.heroLabel.toUpperCase()} N'A PAS PU S'ÉCHAPPER !`;
            else if (isPanic) desired = '🚨 DANGER CRITIQUE ! CASSE VITE LES TUILES !';
            else if (isWarn) desired = '⚠️ VITE ! LE DANGER MONTE !';
            if (dom.hdrTitle.textContent !== desired) dom.hdrTitle.textContent = desired;
        }

        if (dom.vignette) {
            const op = state.caught ? 0.95 : (isWarn ? Math.min(0.9, (danger - 58) / 42) : 0);
            dom.vignette.style.opacity = op.toFixed(2);
        }

        if (dom.emotion) {
            const emo = state.saved ? '🎉' : (state.caught ? '💥' : (isPanic ? '😱 VITE !' : (isWarn ? '💦' : '')));
            if (dom.emotion.textContent !== emo) dom.emotion.textContent = emo;
            dom.emotion.classList.toggle('visible', emo.length > 0);
        }

        // Mouvement 60 FPS + Squash & Stretch organique des avatars (anti-effet carton !)
        const prog = state.saved ? 1 : Math.max(0, Math.min(1, state.trapHeroProg || 0));
        const isMoving = !state.caught && ((state.trapHeroTargetProg - (state.trapHeroProg || 0)) > 0.004 || (state.trapHopTimer || 0) > 0);
        const hopNorm = (state.trapHopTimer || 0) > 0 ? Math.min(1, state.trapHopTimer / 0.45) : 0;
        const hopArcY = -Math.sin(hopNorm * Math.PI) * 11;
        const strideSin = Math.sin(t * (isMoving ? 17 : 4.2));
        const strideY = state.caught
            ? 8
            : (isMoving ? -Math.abs(strideSin) * 5.2 : -Math.abs(strideSin) * 1.4);
        const swayX = state.caught
            ? Math.sin(t * 28) * 3
            : (isMoving ? Math.sin(t * 14) * 1.8 : (isPanic ? Math.sin(t * 24) * 1.8 : Math.sin(t * 3.0) * 1.0));
        // Squash & Stretch organique : étirement au saut, compression à l'atterrissage, respiration vivante à l'arrêt
        let sx = 1 + Math.sin(t * 4.2) * 0.03;
        let sy = 1 - Math.sin(t * 4.2) * 0.035;
        let tiltDeg = isMoving ? (6 + Math.sin(t * 17) * 5) : (isPanic ? Math.sin(t * 22) * 7 : Math.sin(t * 3.0) * 3);
        if (hopNorm > 0.05) {
            const stretch = Math.sin(hopNorm * Math.PI);
            sx = 1 - stretch * 0.11;
            sy = 1 + stretch * 0.14;
            tiltDeg = 8 + stretch * 6;
        } else if (isMoving) {
            const stepSquash = Math.abs(strideSin);
            sx = 1 + (0.5 - stepSquash) * 0.12;
            sy = 1 - (0.5 - stepSquash) * 0.12;
        }
        const shadowScale = Math.max(0.55, 1 + (strideY + hopArcY) * 0.025);

        if (sc === 'triple_chambers_oxygen' && state.chambers) {
            state.chambers.forEach((ch, idx) => {
                const o2El = dom.chamberO2 && dom.chamberO2[idx];
                const hpEl = dom.chamberHp && dom.chamberHp[idx];
                if (o2El) {
                    const air = Math.max(0, Math.round(ch.airPct));
                    o2El.textContent = ch.saved ? '✅ SAUVÉ' : `🫧 ${air}%`;
                    o2El.classList.toggle('is-saved', ch.saved);
                    o2El.classList.toggle('is-low', !ch.saved && air < 55 && air >= 30);
                    o2El.classList.toggle('is-critical', !ch.saved && air < 30);
                }
                if (hpEl) {
                    hpEl.textContent = ch.saved ? 'OUVERT' : `🪨 ${Math.max(0, ch.hp)}`;
                    hpEl.classList.toggle('is-saved', ch.saved);
                }
            });
            return;
        }

        if (sc === 'balloon_spike' || sc === 'serpent_stair_crush') {
            return;
        }

        if (dom.chef) {
            if (sc === 'hanging_heart') {
                const leftPct = 14 + prog * 56;
                const topPct = 24 - prog * 8;
                dom.chef.style.left = `${leftPct.toFixed(1)}%`;
                dom.chef.style.top = `${topPct.toFixed(1)}%`;
            } else if (sc === 'rockfall_lava') {
                const leftPct = 22 + prog * 54;
                const topPct = 16 + prog * 10;
                dom.chef.style.left = `${leftPct.toFixed(1)}%`;
                dom.chef.style.top = `${topPct.toFixed(1)}%`;
            } else if (sc === 'overhead_tunnel') {
                const leftPct = 22 + prog * 54;
                dom.chef.style.left = `${leftPct.toFixed(1)}%`;
            }
            dom.chef.style.setProperty('--dyn-x', `${swayX.toFixed(1)}px`);
            dom.chef.style.setProperty('--dyn-y', `${(strideY + hopArcY).toFixed(1)}px`);
            dom.chef.style.setProperty('--sx', sx.toFixed(3));
            dom.chef.style.setProperty('--sy', sy.toFixed(3));
            dom.chef.style.setProperty('--tilt-deg', `${tiltDeg.toFixed(1)}deg`);
            dom.chef.style.setProperty('--shadow-scale', shadowScale.toFixed(2));
            dom.chef.classList.toggle('is-running', isMoving);
            dom.chef.classList.toggle('is-hopping', hopNorm > 0.05);
            if (chefRig) {
                const pose = state.saved ? 'saved' : (state.caught ? 'drown' : (isMoving ? 'run' : (isPanic ? 'panic' : (isWarn ? 'swim' : 'idle'))));
                chefRig.render({ t, pose, facing: 1, submerged01: sc === 'hanging_heart' ? Math.max(0, (danger - 45) / 55) : 0, airPct: 100 - danger });
            }
        }

        if (dom.companion) {
            const compStrideY = state.caught
                ? 8
                : (isMoving ? -Math.abs(Math.sin(t * 17 + 1.1)) * 4.6 : -Math.abs(Math.sin(t * 4.2 + 0.8)) * 1.4);
            if (sc === 'hanging_heart') {
                const leftPct = Math.max(4, (14 + prog * 56) - 10);
                const topPct = 26 - prog * 8;
                dom.companion.style.left = `${leftPct.toFixed(1)}%`;
                dom.companion.style.top = `${topPct.toFixed(1)}%`;
            } else if (sc === 'rockfall_lava') {
                const leftPct = Math.max(8, (22 + prog * 54) - 10);
                const topPct = 18 + prog * 10;
                dom.companion.style.left = `${leftPct.toFixed(1)}%`;
                dom.companion.style.top = `${topPct.toFixed(1)}%`;
            } else if (sc === 'overhead_tunnel') {
                const leftPct = Math.max(6, (22 + prog * 54) - 11);
                dom.companion.style.left = `${leftPct.toFixed(1)}%`;
            }
            dom.companion.style.setProperty('--dyn-x', `${(-swayX * 0.7).toFixed(1)}px`);
            dom.companion.style.setProperty('--dyn-y', `${(compStrideY + hopArcY * 0.85).toFixed(1)}px`);
            dom.companion.style.setProperty('--sx', sx.toFixed(3));
            dom.companion.style.setProperty('--sy', sy.toFixed(3));
            dom.companion.style.setProperty('--tilt-deg', `${(tiltDeg * 0.9).toFixed(1)}deg`);
            dom.companion.style.setProperty('--shadow-scale', shadowScale.toFixed(2));
            dom.companion.classList.toggle('is-running', isMoving);
            dom.companion.classList.toggle('is-hopping', hopNorm > 0.05);
            if (compRig) {
                const pose = state.saved ? 'saved' : (state.caught ? 'drown' : (isMoving ? 'run' : (isPanic ? 'panic' : 'idle')));
                compRig.render({ t, pose, facing: 1, submerged01: sc === 'hanging_heart' ? Math.max(0, (danger - 45) / 55) : 0, airPct: 100 - danger, phase: 0.9 });
            }
        }

        if (sc === 'hanging_heart') {
            const stamina = Math.max(0, Math.round(100 - danger));
            if (dom.trapHeartRing) dom.trapHeartRing.style.setProperty('--heart-pct', `${stamina}%`);
            if (dom.trapHeartVal) dom.trapHeartVal.textContent = `${stamina}%`;
        } else if (sc === 'overhead_tunnel' && dom.pursuer) {
            const leftPct = Math.min(64, 8 + danger * 0.54);
            const topPct = Math.min(64, 16 + danger * 0.44);
            dom.pursuer.style.left = `${leftPct.toFixed(1)}%`;
            dom.pursuer.style.top = `${topPct.toFixed(1)}%`;
            dom.pursuer.classList.toggle('is-striking', state.caught);
            if (pursuerRig) pursuerRig.render({ t, pose: state.caught ? 'panic' : 'run', facing: 1 });
        }
    }

    function syncVisualFrame(dtSec) {
        if (!state || !dom || !stageEl) return;
        if (state.cfg.scenario !== 'labyrinth') {
            syncTrapFrame();
            return;
        }

        const t = state.elapsedSec;
        const chefPt = samplePath(state.visualChefP);
        const lag = PURSUER_VISUAL_LAG[state.cfg.pursuerType] || 2.5;
        const visualPursuerP = state.caught
            ? Math.max(0, state.visualChefP - lag * 0.55)
            : Math.max(0, state.pursuerP - lag * 0.65);
        const pursuerPt = samplePath(visualPursuerP);

        const gapP = state.visualChefP - state.pursuerP;
        const activeWallIdx = getActiveWallIndex();
        const isRunning = !state.caught && Math.abs(state.targetChefP - state.visualChefP) > 0.3;
        const isPushing = !state.saved && !state.escaping && !state.caught && !isRunning && activeWallIdx >= 0;
        const isWarn = !state.saved && !state.escaping && !state.caught && gapP <= DANGER_WARN_GAP_P;
        const isPanic = !state.saved && !state.escaping && !state.caught && gapP <= DANGER_PANIC_GAP_P;

        stageEl.classList.toggle('rescue-saved', state.saved);
        stageEl.classList.toggle('rescue-caught', state.caught);
        stageEl.classList.toggle('rescue-danger-high', isWarn);
        stageEl.classList.toggle('rescue-danger-critical', isPanic);

        if (dom.hdrTitle) {
            let desiredTitle = state.cfg.title;
            if (state.saved) {
                desiredTitle = `👑 ${(state.cfg.heroLabel || 'CHEF').toUpperCase()} SAUVÉ ! +${state.cfg.bonusTime}s • +${state.cfg.bonusMoves} COUPS ⚡`;
            } else if (state.escaping) {
                desiredTitle = '🏃‍♂️ VOIE LIBRE ! DIRECTION LA SORTIE !';
            } else if (state.caught) {
                desiredTitle = `😱 ${(state.cfg.heroLabel || 'LE CHEF').toUpperCase()} A ÉTÉ ATTRAPÉ !`;
            } else if (isPanic) {
                desiredTitle = '🚨 DANGER IMMINENT ! CASSE VITE LES TUILES !';
            } else if (isWarn) {
                desiredTitle = '⚠️ VITE ! LE DANGER ARRIVE !';
            }
            if (dom.hdrTitle.textContent !== desiredTitle) dom.hdrTitle.textContent = desiredTitle;
        }

        if (dom.vignette) {
            const intensity = state.caught
                ? 0.95
                : (isWarn ? Math.max(0.22, Math.min(0.92, (DANGER_WARN_GAP_P - gapP) / (DANGER_WARN_GAP_P - CATCH_GAP_P))) : 0);
            dom.vignette.style.opacity = intensity.toFixed(2);
        }

        if (dom.chef) {
            const strideY = isRunning ? -Math.abs(Math.sin(t * 16)) * 4.5 : (isPushing ? Math.sin(t * 11) * 1.1 : 0);
            const pushX = isPushing ? Math.sin(t * 11) * 1.8 * chefPt.dir : 0;
            dom.chef.style.left = `${chefPt.x.toFixed(2)}%`;
            dom.chef.style.top = `${chefPt.y.toFixed(2)}%`;
            dom.chef.style.setProperty('--face-dir', String(chefPt.dir));
            dom.chef.style.setProperty('--dyn-x', `${pushX.toFixed(1)}px`);
            dom.chef.style.setProperty('--dyn-y', `${strideY.toFixed(1)}px`);
            dom.chef.classList.toggle('is-running', isRunning);
            dom.chef.classList.toggle('is-climbing', isRunning && chefPt.isStairs);
            dom.chef.classList.toggle('is-pushing', isPushing);
            dom.chef.classList.toggle('is-panicking', isWarn);
            dom.chef.classList.toggle('is-caught', state.caught);
            if (chefRig) {
                const pose = state.saved ? 'saved' : (state.caught ? 'drown' : (isRunning ? (chefPt.isStairs ? 'climb' : 'run') : (isPanic ? 'panic' : (isPushing ? 'push' : 'idle'))));
                chefRig.render({ t, pose, facing: chefPt.dir });
            }

            if (dom.emotion) {
                const emo = state.saved || state.escaping ? '🎉' : (state.caught ? '💥' : (isPanic ? '😱 VITE !' : (isWarn ? '💦' : '')));
                if (dom.emotion.textContent !== emo) dom.emotion.textContent = emo;
                dom.emotion.classList.toggle('visible', emo.length > 0);
            }
        }

        if (isRunning && dtSec > 0) {
            state.chefDustAccum += dtSec;
            if (state.chefDustAccum >= 0.12) {
                state.chefDustAccum = 0;
                spawnDustPuff(chefPt.x - chefPt.dir * 2.5, chefPt.y, 'chef');
            }
        }

        if (dom.companion) {
            const compP = Math.min(100, state.visualChefP + 4.4);
            const compPt = samplePath(compP);
            const compStrideY = isRunning ? -Math.abs(Math.sin(t * 16 + 1.2)) * 4.2 : 0;
            dom.companion.style.left = `${compPt.x.toFixed(2)}%`;
            dom.companion.style.top = `${compPt.y.toFixed(2)}%`;
            dom.companion.style.setProperty('--face-dir', String(compPt.dir));
            dom.companion.style.setProperty('--dyn-y', `${compStrideY.toFixed(1)}px`);
            dom.companion.classList.toggle('is-running', isRunning);
            dom.companion.classList.toggle('is-climbing', isRunning && compPt.isStairs);
            dom.companion.classList.toggle('is-panicking', isWarn);
            if (compRig) {
                const pose = state.saved ? 'saved' : (state.caught ? 'drown' : (isRunning ? (compPt.isStairs ? 'climb' : 'run') : (isPanic ? 'panic' : 'idle')));
                compRig.render({ t, pose, facing: compPt.dir, phase: 0.7 });
            }
        }

        if (dom.pursuer) {
            let dynX = 0, dynY = 0, dynRot = 0;
            if (state.cfg.pursuerType === 'snake') {
                dynY = Math.sin(t * 8.5) * 2.6;
                dynX = Math.cos(t * 4.25) * 2.2 * pursuerPt.dir;
                dynRot = Math.sin(t * 8.5) * 4.2;
            } else if (state.cfg.pursuerType === 'spider') {
                dynY = -Math.abs(Math.sin(t * 12)) * 3.2;
                dynX = Math.sin(t * 6) * 2.0 * pursuerPt.dir;
                dynRot = Math.sin(t * 12) * 5.0;
            } else if (state.cfg.pursuerType === 'crocodile') {
                dynY = -Math.abs(Math.sin(t * 7.2)) * 3.0;
                dynX = Math.sin(t * 7.2) * 1.8 * pursuerPt.dir;
                dynRot = Math.cos(t * 7.2) * 3.8;
            } else if (state.cfg.pursuerType === 'boulder') {
                dynY = -Math.abs(Math.sin(t * 14)) * 2.8;
                dom.pursuer.style.setProperty('--roll-deg', `${state.boulderAngle.toFixed(1)}deg`);
                if (dtSec > 0 && !state.saved && !state.escaping && !state.caught) {
                    state.pursuerDustAccum += dtSec;
                    if (state.pursuerDustAccum >= 0.14) {
                        state.pursuerDustAccum = 0;
                        spawnDustPuff(pursuerPt.x - pursuerPt.dir * 3.2, pursuerPt.y, 'boulder');
                    }
                }
            } else if (state.cfg.pursuerType === 'wasp') {
                dynY = Math.sin(t * 11) * 5.2;
                dynX = Math.cos(t * 5.5) * 3.4;
                dynRot = Math.sin(t * 11) * 6.5;
            } else if (state.cfg.pursuerType === 'crab') {
                dynY = -Math.abs(Math.sin(t * 10)) * 2.6;
                dynRot = Math.sin(t * 10) * 6.0;
            }

            dom.pursuer.style.left = `${pursuerPt.x.toFixed(2)}%`;
            dom.pursuer.style.top = `${pursuerPt.y.toFixed(2)}%`;
            dom.pursuer.style.setProperty('--face-dir', String(pursuerPt.dir));
            dom.pursuer.style.setProperty('--dyn-x', `${dynX.toFixed(1)}px`);
            dom.pursuer.style.setProperty('--dyn-y', `${dynY.toFixed(1)}px`);
            dom.pursuer.style.setProperty('--dyn-rot', `${dynRot.toFixed(1)}deg`);
            dom.pursuer.classList.toggle('is-climbing', pursuerPt.isStairs);
            dom.pursuer.classList.toggle('is-striking', state.caught);
            dom.pursuer.classList.toggle('is-lunging', !state.caught && gapP <= DANGER_PANIC_GAP_P);
            if (pursuerRig) pursuerRig.render({ t, pose: state.caught ? 'panic' : 'run', facing: pursuerPt.dir });
        }

        if (dom.hazard) {
            const waveSwell = Math.sin(t * 4.2) * 1.6;
            const wPct = Math.min(100, Math.max(20, 22 + state.pursuerP * 1.15 + waveSwell));
            const hPct = Math.min(84, Math.max(15, 16 + state.pursuerP * 0.78 + waveSwell * 0.7));
            dom.hazard.style.width = `${wPct.toFixed(2)}%`;
            dom.hazard.style.height = `${hPct.toFixed(2)}%`;
        }
    }

    function triggerHardcoreCaught() {
        if (!state || state.caught) return;
        state.caught = true;
        stopAnimationLoop();
        syncVisualFrame(0);

        try {
            if (stageEl) {
                stageEl.classList.remove('diorama-hit');
                void stageEl.offsetWidth;
                stageEl.classList.add('diorama-hit');
            }
            const rect = stageEl ? stageEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: 160, width: 0, height: 0 };
            if (api.showFloatingText) {
                api.showFloatingText(rect.left + rect.width / 2, rect.top + 60, `😱 ${(state.cfg.heroLabel || 'CHEF').toUpperCase()} ATTRAPÉ !`, '#EF4444');
            }
            if (window.DabaliVFX && typeof window.DabaliVFX.burst === 'function') {
                window.DabaliVFX.burst(rect.left + rect.width / 2, rect.top + 80, '#EF4444', 26);
            }
        } catch (_) {}

        if (typeof api.triggerRescueFailure === 'function') {
            api.triggerRescueFailure(state.cfg.caughtMessage, state.cfg.heroLabel);
        }
    }

    function stepSimulation(dtSec) {
        if (!state || state.saved || state.caught || !api) return;
        const clampedDt = Math.max(0, Math.min(0.05, dtSec));
        state.elapsedSec += clampedDt;

        // NOUVEAU SCÉNARIO : 3 Cabines Inondées + Indicateur d'Air O₂ individuel (Capture 2) !
        if (state.cfg.scenario === 'triple_chambers_oxygen' && state.chambers) {
            let maxDanger = 0;
            let someoneDrowned = false;
            state.chambers.forEach(ch => {
                if (ch.saved) {
                    ch.waterPct = Math.max(4, ch.waterPct - 65 * clampedDt);
                    ch.airPct = 100;
                    return;
                }
                ch.waterPct = Math.min(96, ch.waterPct + ch.riseRate * clampedDt);
                if (ch.waterPct >= 62) {
                    const depthFactor = 0.7 + ((ch.waterPct - 62) / 34) * 0.9;
                    ch.airPct = Math.max(0, ch.airPct - ch.airDrainRate * depthFactor * clampedDt);
                }
                const chDanger = Math.max(ch.waterPct * 0.72, 100 - ch.airPct);
                if (chDanger > maxDanger) maxDanger = chDanger;
                if (ch.airPct <= 0) someoneDrowned = true;
            });
            state.trapDangerPct = maxDanger;
            if (physicsScene) {
                physicsScene.update(clampedDt, { chambers: state.chambers });
            }
            syncTrapFrame();
            if (someoneDrowned) {
                triggerHardcoreCaught();
            }
            return;
        }

        // Scénarios pièges (Chute Rochers/Lave, Pont Cœur ❤️, Tunnel, Ballon & Pointe, Python Articulé) + Physique Canvas 2D 60 FPS !
        if (state.cfg.scenario !== 'labyrinth') {
            const rate = state.cfg.drainPerSec || state.cfg.risePerSec || state.cfg.crawlPerSec || 1.9;
            state.trapDangerPct = Math.min(100, state.trapDangerPct + rate * clampedDt);

            const diffProg = (state.trapHeroTargetProg || 0) - (state.trapHeroProg || 0);
            if (Math.abs(diffProg) > 0.002) {
                const progStep = Math.min(Math.abs(diffProg), 0.72 * clampedDt);
                state.trapHeroProg = (state.trapHeroProg || 0) + Math.sign(diffProg) * progStep;
            } else {
                state.trapHeroProg = state.trapHeroTargetProg || 0;
            }
            if ((state.trapHopTimer || 0) > 0) {
                state.trapHopTimer = Math.max(0, state.trapHopTimer - clampedDt);
            }

            if (physicsScene) {
                const totalMax = state.cfg.wallHp.reduce((a, b) => a + b, 0);
                physicsScene.update(clampedDt, {
                    dangerPct: state.trapDangerPct,
                    rocksRatio: getTotalBricksLeft() / Math.max(1, totalMax),
                    heroProg: state.trapHeroProg || 0,
                    saved: state.saved,
                    caught: state.caught
                });
            }
            syncTrapFrame();
            if (state.trapDangerPct >= 100) {
                triggerHardcoreCaught();
            }
            return;
        }

        // Scénario Labyrinthe 3D Multi-Étages 60 FPS
        const diffChef = state.targetChefP - state.visualChefP;
        if (Math.abs(diffChef) > 0.05) {
            const runSpeed = state.escaping ? CHEF_RUN_SPEED * 1.45 : CHEF_RUN_SPEED;
            const step = Math.min(Math.abs(diffChef), runSpeed * clampedDt);
            state.visualChefP += Math.sign(diffChef) * step;
        } else {
            state.visualChefP = state.targetChefP;
        }

        if (state.escaping) {
            syncVisualFrame(clampedDt);
            if (state.visualChefP >= 98.2) triggerChefSavedRewards();
            return;
        }

        const pursuerPt = samplePath(state.pursuerP);
        const gapBefore = state.visualChefP - state.pursuerP;
        const surgeFactor = (state.cfg.pursuerType === 'snake' || state.cfg.pursuerType === 'crocodile' || state.cfg.pursuerType === 'spider') && gapBefore < 16
            ? 1 + 0.22 * Math.sin(state.elapsedSec * 5.2)
            : 1;
        state.pursuerP = Math.min(96, state.pursuerP + state.cfg.speedPerSec * surgeFactor * clampedDt);

        if (state.cfg.pursuerType === 'boulder') {
            state.boulderAngle = (state.boulderAngle + clampedDt * 290 * pursuerPt.dir) % 360;
        }

        state.chefP = state.visualChefP;
        syncVisualFrame(clampedDt);

        if (state.pursuerP >= state.visualChefP - CATCH_GAP_P) {
            triggerHardcoreCaught();
        }
    }

    function startAnimationLoop() {
        stopAnimationLoop();
        if (!state || state.saved || state.caught) return;

        const scheduleNext = (cb) => {
            if (typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(cb);
            else rafId = setTimeout(() => cb(Date.now()), 16);
        };

        const tick = (ts) => {
            if (!state || state.saved || state.caught || !api) {
                stopAnimationLoop();
                return;
            }
            if (!lastFrameTs) lastFrameTs = ts;
            if (api.isGameActive && !api.isGameActive()) {
                lastFrameTs = ts;
                scheduleNext(tick);
                return;
            }
            const dtSec = (ts - lastFrameTs) / 1000;
            lastFrameTs = ts;
            stepSimulation(dtSec);
            if (state && !state.saved && !state.caught) scheduleNext(tick);
        };

        scheduleNext(tick);
    }

    function triggerChefSavedRewards() {
        if (!state || !api || state.saved) return;
        state.saved = true;
        state.escaping = false;
        state.visualChefP = 99;
        state.targetChefP = 99;
        state.chefP = 99;
        stopAnimationLoop();
        renderWallsAndCounter();
        syncVisualFrame(0);

        if (dom && dom.viewport && !dom.viewport.querySelector('.labyrinth-saved-overlay')) {
            const ov = document.createElement('div');
            ov.className = 'labyrinth-saved-overlay';
            ov.innerHTML = `<span>👑 ${(state.cfg.heroLabel || 'CHEF').toUpperCase()} SAUVÉ ! COFFRE BONUS ACTIVÉ ⚡</span>`;
            dom.viewport.appendChild(ov);
        }

        const cfg = state.cfg;
        try {
            api.addBonusScore(cfg.rewardPts || 500);
            if (cfg.bonusMoves && api.addBonusMoves) api.addBonusMoves(cfg.bonusMoves);
            if (cfg.bonusTime && api.addBonusTime) api.addBonusTime(cfg.bonusTime);
            if (cfg.bonusSpecials && api.spawnBonusSpecialTiles) api.spawnBonusSpecialTiles(cfg.bonusSpecials);

            const rect = stageEl ? stageEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: 150, width: 0, height: 0 };
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            api.showFloatingText(cx, cy, `👑 SAUVETAGE RÉUSSI ! +${cfg.bonusTime}s • +${cfg.bonusMoves} COUPS ⚡`, '#00FF7F');
            if (window.DabaliVFX) {
                if (typeof window.DabaliVFX.burst === 'function') window.DabaliVFX.burst(cx, cy, '#FFD700', 36);
                if (typeof window.DabaliVFX.victoryConfetti === 'function') window.DabaliVFX.victoryConfetti();
            }
            if (window.DabaliAudioPro && typeof window.DabaliAudioPro.playDjembeRoll === 'function') {
                window.DabaliAudioPro.playDjembeRoll('victory');
            }
        } catch (_) {}
    }

    function launchEnergyComets(destroyedCells, targetWallIdx, cometCount = 3, onImpact) {
        const viewport = dom?.viewport || stageEl?.querySelector('#rescue-cave-viewport');
        const wallEl = state?.cfg.scenario === 'labyrinth'
            ? stageEl?.querySelector(`.labyrinth-brick-wall[data-wall-idx="${targetWallIdx}"]`)
            : (dom?.trapRockFill || dom?.trapGate || viewport);
        const targetAnchor = wallEl || viewport;
        if (!targetAnchor) {
            if (onImpact) onImpact();
            return;
        }

        const tgtRect = targetAnchor.getBoundingClientRect();
        const endX = tgtRect.left + tgtRect.width / 2;
        const endY = tgtRect.top + tgtRect.height / 2;
        const boardRect = document.getElementById('grid')?.getBoundingClientRect()
            || { left: window.innerWidth * 0.25, top: window.innerHeight * 0.55, width: 220, height: 220 };
        const colors = [
            { core: '#FFF7ED', glow: '#EF4444', trail: '#FF5722' },
            { core: '#F0F9FF', glow: '#38BDF8', trail: '#0284C7' },
            { core: '#FEFCE8', glow: '#FFD700', trail: '#F59E0B' }
        ];

        const maxComets = document.body?.classList.contains('eco-gpu-mode') ? 2 : 5;
        const count = Math.max(1, Math.min(maxComets, cometCount));
        for (let i = 0; i < count; i++) {
            const cell = Array.isArray(destroyedCells) && destroyedCells[i] ? destroyedCells[i] : null;
            const startX = cell ? boardRect.left + ((cell.c + 0.5) / 8) * boardRect.width : boardRect.left + (0.2 + Math.random() * 0.6) * boardRect.width;
            const startY = cell ? boardRect.top + ((cell.r + 0.5) / 8) * boardRect.height : boardRect.top + (0.25 + Math.random() * 0.45) * boardRect.height;

            const pal = colors[i % colors.length];
            const comet = document.createElement('div');
            comet.className = 'rescue-energy-comet';
            comet.style.left = `${startX}px`;
            comet.style.top = `${startY}px`;
            comet.style.setProperty('--comet-core', pal.core);
            comet.style.setProperty('--comet-glow', pal.glow);
            comet.style.setProperty('--comet-trail', pal.trail);
            document.body.appendChild(comet);

            const midX = (startX + endX) / 2 + (i % 2 === 0 ? 38 : -38);
            const midY = (startY + endY) / 2 - 20;
            const delay = i * 50;

            if (typeof comet.animate === 'function') {
                const anim = comet.animate([
                    { transform: 'translate3d(0, 0, 0) scale(0.7)', opacity: 0.9 },
                    { transform: `translate3d(${midX - startX}px, ${midY - startY}px, 0) scale(1.3)`, opacity: 1, offset: 0.5 },
                    { transform: `translate3d(${endX - startX}px, ${endY - startY}px, 0) scale(0.95)`, opacity: 1 }
                ], { duration: 340, delay, easing: 'cubic-bezier(0.22, 0.8, 0.36, 1)' });
                anim.onfinish = () => {
                    comet.remove();
                    if (i === 0) spawnBrickDebris(endX, endY);
                };
            } else {
                setTimeout(() => comet.remove(), 340 + delay);
            }
        }

        setTimeout(() => {
            if (stageEl) {
                stageEl.classList.remove('diorama-hit');
                void stageEl.offsetWidth;
                stageEl.classList.add('diorama-hit');
                setTimeout(() => stageEl?.classList.remove('diorama-hit'), 240);
            }
            if (onImpact) onImpact();
        }, 330);
    }

    function spawnBrickDebris(cx, cy) {
        if (!document.body?.classList.contains('eco-gpu-mode')) {
            const brickColors = ['#EF4444', '#F59E0B', '#3B82F6', '#A855F7', '#FDE047'];
            for (let i = 0; i < 6; i++) {
                const p = document.createElement('div');
                p.className = 'rescue-brick-debris';
                const angle = (i / 6) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
                const dist = 22 + Math.random() * 30;
                p.style.left = `${cx}px`;
                p.style.top = `${cy}px`;
                p.style.background = brickColors[i % brickColors.length];
                p.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
                p.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
                document.body.appendChild(p);
                setTimeout(() => p.remove(), 460);
            }
        }
        try {
            if (window.DabaliVFX && typeof window.DabaliVFX.burst === 'function') {
                window.DabaliVFX.burst(cx, cy, '#FFD700', 12);
            }
        } catch (_) {}
    }

    function computeBrickDamage(destroyedCells, comboCount, usedSuperCombo) {
        const rawTiles = Array.isArray(destroyedCells) && destroyedCells.length > 0 ? destroyedCells.length : 3;
        const base = Math.max(3, rawTiles);
        if (usedSuperCombo) return Math.round(base * 1.45);
        if (comboCount >= 2 || rawTiles >= 5) return Math.round(base * 1.2);
        return base;
    }

    window.DabaliRescue = {
        getConfigForLevel(lvl) { return RESCUE_LEVELS[lvl] || null; },
        isRescueLevel,
        isCorridorLevel,
        isCorridorCell,

        initForLevel(lvl, helpers) {
            cleanup();
            const cfg = RESCUE_LEVELS[lvl];
            if (!cfg) return false;
            api = helpers;
            const startP = cfg.wallHp.length === 6 ? 21 : 18;
            state = {
                level: lvl,
                cfg,
                walls: [...cfg.wallHp],
                visualChefP: startP,
                targetChefP: startP,
                chefP: startP,
                pursuerP: 0.5,
                trapDangerPct: 0,
                trapHeroProg: 0,
                trapHeroTargetProg: 0,
                trapHopTimer: 0,
                chambers: cfg.scenario === 'triple_chambers_oxygen'
                    ? [0, 1, 2].map(i => ({
                        idx: i,
                        hero: (cfg.heroes && cfg.heroes[i]) || ['chef', 'mama', 'yao'][i],
                        hp: cfg.wallHp[i] || 24,
                        maxHp: cfg.wallHp[i] || 24,
                        waterPct: 16 + i * 3,
                        airPct: 100,
                        riseRate: (cfg.waterRates && cfg.waterRates[i]) || (2.3 + i * 0.2),
                        airDrainRate: cfg.airDrainRate || 4.2,
                        saved: false
                    }))
                    : null,
                elapsedSec: 0,
                boulderAngle: 0,
                chefDustAccum: 0,
                pursuerDustAccum: 0,
                escaping: false,
                saved: false,
                caught: false
            };
            ensureStageDom();
            renderWallsAndCounter();
            syncVisualFrame(0);
            if (typeof window.updateTileSize === 'function') {
                setTimeout(() => window.updateTileSize(), 30);
            }
            startAnimationLoop();
            return true;
        },

        onPlayerMoveResolved({ destroyedCells = [], comboCount = 1, usedSuperCombo = false } = {}) {
            if (!state || state.saved || state.escaping || state.caught || !api) return;
            const activeIdx = getActiveWallIndex();
            if (activeIdx === -1) return;

            const damage = computeBrickDamage(destroyedCells, comboCount, usedSuperCombo);
            const cometCount = usedSuperCombo ? 5 : (comboCount >= 2 || destroyedCells.length >= 5 ? 4 : 2);

            const applyBrickDamage = () => {
                if (!state || state.saved || state.escaping || state.caught) return;

                if (state.cfg.scenario === 'triple_chambers_oxygen' && state.chambers) {
                    // Routage par colonnes de la grille 8×8 : col 0-2 -> Cabine 0, col 3-4 -> Cabine 1, col 5-7 -> Cabine 2 !
                    const bucketHits = [0, 0, 0];
                    if (Array.isArray(destroyedCells) && destroyedCells.length > 0) {
                        destroyedCells.forEach(cell => {
                            const c = Number(cell.c);
                            if (c <= 2) bucketHits[0]++;
                            else if (c <= 4) bucketHits[1]++;
                            else bucketHits[2]++;
                        });
                    } else {
                        bucketHits[1] = 1;
                    }
                    const totalBucket = Math.max(1, bucketHits[0] + bucketHits[1] + bucketHits[2]);

                    for (let i = 0; i < 3; i++) {
                        if (bucketHits[i] <= 0) continue;
                        let targetIdx = i;
                        if (state.chambers[targetIdx].saved) {
                            // Redirige automatiquement vers la cabine en danger la plus critique !
                            const alive = state.chambers.filter(ch => !ch.saved).sort((a, b) => (a.airPct - b.airPct) || (b.waterPct - a.waterPct));
                            if (!alive.length) break;
                            targetIdx = alive[0].idx;
                        }
                        const share = Math.max(2, Math.round(damage * (bucketHits[i] / totalBucket)));
                        const ch = state.chambers[targetIdx];
                        ch.hp = Math.max(0, ch.hp - share);
                        state.walls[targetIdx] = ch.hp;
                        ch.waterPct = Math.max(10, ch.waterPct - (usedSuperCombo ? 14 : (comboCount >= 2 ? 9 : 4.5)));
                        if (ch.airPct < 100) ch.airPct = Math.min(100, ch.airPct + (usedSuperCombo ? 14 : 6));
                        if (physicsScene) physicsScene.triggerImpactBurst(0.17 + targetIdx * 0.33, 0.72, '#38BDF8');
                        if (ch.hp <= 0 && !ch.saved) {
                            ch.saved = true;
                            ch.airPct = 100;
                            ch.waterPct = 4;
                            if (physicsScene) physicsScene.triggerImpactBurst(0.17 + targetIdx * 0.33, 0.5, '#10B981');
                        }
                    }

                    // Super-combo / Combo x2+ donne aussi un souffle d'air aux 3 cabines !
                    if (usedSuperCombo || comboCount >= 2) {
                        state.chambers.forEach(ch => {
                            if (!ch.saved) {
                                ch.waterPct = Math.max(10, ch.waterPct - (usedSuperCombo ? 10 : 5));
                                ch.airPct = Math.min(100, ch.airPct + (usedSuperCombo ? 12 : 6));
                            }
                        });
                    }

                    renderWallsAndCounter();
                // Faire vibrer/réagir visuellement l'obstacle actif ou la grille verrouillée à chaque coup !
                if (stageEl) {
                    const hitTarget = stageEl.querySelector('.labyrinth-brick-wall.is-active-wall') || dom?.trapGate;
                    if (hitTarget) {
                        hitTarget.classList.remove('obstacle-hit-shake');
                        void hitTarget.offsetWidth;
                        hitTarget.classList.add('obstacle-hit-shake');
                    }
                }
                    if (state.chambers.every(ch => ch.saved)) {
                        triggerChefSavedRewards();
                        return;
                    }
                    syncVisualFrame(0);
                    return;
                }

                let rem = damage;
                for (let i = 0; i < state.walls.length && rem > 0; i++) {
                    if (state.walls[i] > 0) {
                        const hit = Math.min(state.walls[i], rem);
                        state.walls[i] -= hit;
                        rem -= hit;
                    }
                }

                // Sur Ballon & Pointe, chaque casse relâche un peu de pression du ballon !
                if (state.cfg.scenario === 'balloon_spike') {
                    state.trapDangerPct = Math.max(0, state.trapDangerPct - (usedSuperCombo ? 14 : (comboCount >= 2 ? 8 : 3.5)));
                }

                // Combos offrent un répit tactique (repoussent le poursuivant ou rechargent le cœur / font baisser la lave)
                if (usedSuperCombo || comboCount >= 2) {
                    if (state.cfg.scenario === 'labyrinth') {
                        const pushBack = usedSuperCombo ? 5.5 : 3.0;
                        state.pursuerP = Math.max(0.5, state.pursuerP - pushBack);
                    } else {
                        const relief = usedSuperCombo ? 12 : 6.5;
                        state.trapDangerPct = Math.max(0, state.trapDangerPct - relief);
                    }
                }

                renderWallsAndCounter();
                // Faire vibrer/réagir visuellement l'obstacle actif ou la grille verrouillée à chaque coup !
                if (stageEl) {
                    const hitTarget = stageEl.querySelector('.labyrinth-brick-wall.is-active-wall') || dom?.trapGate;
                    if (hitTarget) {
                        hitTarget.classList.remove('obstacle-hit-shake');
                        void hitTarget.offsetWidth;
                        hitTarget.classList.add('obstacle-hit-shake');
                    }
                }

                if (getTotalBricksLeft() <= 0) {
                    if (state.cfg.scenario === 'labyrinth') {
                        state.escaping = true;
                        state.targetChefP = 99;
                        syncVisualFrame(0);
                    } else {
                        state.trapHeroTargetProg = 1;
                        state.trapHeroProg = 1;
                        state.trapHopTimer = 0.45;
                        triggerChefSavedRewards();
                    }
                    return;
                }

                if (state.cfg.scenario === 'labyrinth') {
                    state.targetChefP = computeTargetChefP();
                } else {
                    const totalMax = Math.max(1, state.cfg.wallHp.reduce((a, b) => a + b, 0));
                    state.trapHeroTargetProg = Math.min(0.96, 1 - (getTotalBricksLeft() / totalMax));
                    state.trapHopTimer = 0.45;
                }
                syncVisualFrame(0);
            };

            launchEnergyComets(destroyedCells, activeIdx, cometCount, applyBrickDamage);
        },

        _getStateForTest() {
            return state ? {
                level: state.level,
                scenario: state.cfg.scenario,
                hero: state.cfg.hero,
                decor: state.cfg.decor,
                walls: [...state.walls],
                obstacleCount: state.walls.length,
                remainingObstacles: getRemainingObstaclesCount(),
                bricksLeft: getTotalBricksLeft(),
                visualChefP: state.visualChefP,
                targetChefP: state.targetChefP,
                pursuerP: state.pursuerP,
                trapDangerPct: state.trapDangerPct,
                trapHeroProg: state.trapHeroProg,
                trapHeroTargetProg: state.trapHeroTargetProg,
                chambers: state.chambers ? state.chambers.map(c => ({ ...c })) : null,
                fluidLevelNorm: physicsScene && typeof physicsScene.getFluidLevelNorm === 'function' ? physicsScene.getFluidLevelNorm() : 0,
                boulderAngle: state.boulderAngle,
                escaping: state.escaping,
                saved: state.saved,
                caught: state.caught
            } : null;
        },

        _stepForTest(dtSec) { stepSimulation(dtSec); },
        reposition() {},
        cleanup
    };
})();
