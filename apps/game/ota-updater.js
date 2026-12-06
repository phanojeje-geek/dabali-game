// ============================================================================
// DABALI GAME — MOTEUR DE MISE À JOUR SILENCIEUSE OTA (AUTO-HÉBERGÉ VERCEL)
// - Compatible Android Capacitor 7 + @capgo/capacitor-updater (mode manuel delta)
// - Zéro Play Store, zéro réinstallation APK, zéro perte de progression
// - Téléchargement DELTA fichier par fichier vérifié par SHA-256 (les MP3/vidéo
//   déjà dans l'APK sont réutilisés localement avec 0 octet téléchargé !)
// - Rollback automatique anti-crash si notifyAppReady() n'est pas appelé
// ============================================================================
(function () {
    'use strict';

    const OTA_MANIFEST_URL = 'https://game.dabaligame.fun/ota-manifest.json';
    const NATIVE_VERSION_CODE = 8; // Doit correspondre à android/app/build.gradle versionCode
    const CHECK_COOLDOWN_MS = 10 * 60 * 1000; // Vérifie au max toutes les 10 min

    let isCheckingOta = false;
    let lastCheckAt = 0;
    let pendingBundle = null;

    function getUpdaterPlugin() {
        return window.Capacitor?.Plugins?.CapacitorUpdater || null;
    }

    function isNativeOtaEnv() {
        const cap = window.Capacitor;
        if (!cap) return false;
        const isNative = typeof cap.isNativePlatform === 'function' ? cap.isNativePlatform() : false;
        return Boolean(isNative && getUpdaterPlugin());
    }

    function parseSemver(ver) {
        if (!ver || typeof ver !== 'string') return [0, 0, 0];
        const cleaned = ver.trim().replace(/^v/i, '').split('-')[0];
        const parts = cleaned.split('.').map(n => parseInt(n, 10));
        return [
            Number.isFinite(parts[0]) ? parts[0] : 0,
            Number.isFinite(parts[1]) ? parts[1] : 0,
            Number.isFinite(parts[2]) ? parts[2] : 0
        ];
    }

    function isVersionNewer(remoteVer, localVer) {
        const r = parseSemver(remoteVer);
        const l = parseSemver(localVer);
        for (let i = 0; i < 3; i++) {
            if (r[i] > l[i]) return true;
            if (r[i] < l[i]) return false;
        }
        return false;
    }

    async function readLocalBundleVersion(updater) {
        // 1. Lire la version embarquée dans le bundle actif (ota-version.json)
        let bundleJsonVersion = '';
        try {
            const res = await fetch('./ota-version.json', { cache: 'no-store' });
            if (res.ok) {
                const cfg = await res.json();
                if (cfg && cfg.version) bundleJsonVersion = String(cfg.version);
            }
        } catch (_) {}

        // 2. Croiser avec la version reportée par le plugin natif CapacitorUpdater
        try {
            const cur = await updater.current();
            const activeVer = cur?.bundle?.version && cur.bundle.version !== 'builtin'
                ? String(cur.bundle.version)
                : String(cur?.native || '');
            if (bundleJsonVersion && activeVer) {
                return isVersionNewer(bundleJsonVersion, activeVer) ? bundleJsonVersion : activeVer;
            }
            return bundleJsonVersion || activeVer || '6.2.0';
        } catch (_) {
            return bundleJsonVersion || '6.2.0';
        }
    }

    function showOtaReadyBanner(remoteVersion, notes, onApplyNow) {
        const existing = document.getElementById('dabali-ota-banner');
        if (existing) existing.remove();

        const banner = document.createElement('div');
        banner.id = 'dabali-ota-banner';
        banner.setAttribute('role', 'status');
        banner.style.cssText = [
            'position:fixed',
            'bottom:14px',
            'left:50%',
            'transform:translateX(-50%)',
            'z-index:99998',
            'width:min(92vw, 390px)',
            'background:linear-gradient(135deg, rgba(15, 23, 42, 0.96), rgba(6, 78, 59, 0.96))',
            'border:1.8px solid #FFD700',
            'border-radius:18px',
            'padding:11px 14px',
            'color:#FFFFFF',
            'box-shadow:0 14px 34px rgba(0, 0, 0, 0.65)',
            'display:flex',
            'align-items:center',
            'gap:10px',
            'font-family:inherit'
        ].join(';');

        const safeVer = String(remoteVersion || '').replace(/[<>&"']/g, '');
        const safeNotes = String(notes || 'Nouvelles améliorations prêtes !').replace(/[<>&"']/g, '').slice(0, 95);

        banner.innerHTML = `
            <div style="font-size:1.45rem;flex-shrink:0;">🚀</div>
            <div style="flex:1;min-width:0;text-align:left;">
                <div style="font-size:0.84rem;font-weight:900;color:#FFD700;">Mise à jour v${safeVer} prête !</div>
                <div style="font-size:0.74rem;color:#E2E8F0;line-height:1.25;margin-top:2px;">${safeNotes}</div>
            </div>
            <button type="button" id="ota-apply-now-btn" style="background:linear-gradient(135deg,#FFD700,#F59E0B);color:#0F172A;border:none;border-radius:12px;padding:7px 11px;font-size:0.76rem;font-weight:900;cursor:pointer;flex-shrink:0;">Appliquer</button>
            <button type="button" id="ota-dismiss-btn" aria-label="Plus tard" style="background:transparent;border:none;color:#94A3B8;font-size:1.2rem;cursor:pointer;padding:0 3px;flex-shrink:0;">&times;</button>
        `;

        banner.querySelector('#ota-dismiss-btn')?.addEventListener('click', () => banner.remove());
        banner.querySelector('#ota-apply-now-btn')?.addEventListener('click', () => {
            banner.remove();
            onApplyNow();
        });

        document.body.appendChild(banner);
    }

    function showNativeApkRequiredBanner(remoteVersion, apkUrl) {
        const existing = document.getElementById('dabali-ota-banner');
        if (existing) existing.remove();
        const safeUrl = /^https?:\/\//i.test(String(apkUrl || '')) ? apkUrl : 'https://dabaligame.fun/#installer';
        const safeVer = String(remoteVersion || '').replace(/[<>&"']/g, '');

        const banner = document.createElement('div');
        banner.id = 'dabali-ota-banner';
        banner.style.cssText = [
            'position:fixed',
            'bottom:14px',
            'left:50%',
            'transform:translateX(-50%)',
            'z-index:99998',
            'width:min(92vw, 390px)',
            'background:linear-gradient(135deg, rgba(15, 23, 42, 0.97), rgba(180, 83, 9, 0.95))',
            'border:1.8px solid #FFD700',
            'border-radius:18px',
            'padding:11px 14px',
            'color:#FFFFFF',
            'box-shadow:0 14px 34px rgba(0, 0, 0, 0.65)',
            'display:flex',
            'align-items:center',
            'gap:10px'
        ].join(';');

        banner.innerHTML = `
            <div style="font-size:1.45rem;flex-shrink:0;">📲</div>
            <div style="flex:1;min-width:0;text-align:left;">
                <div style="font-size:0.84rem;font-weight:900;color:#FFD700;">Nouvel APK v${safeVer} disponible</div>
                <div style="font-size:0.74rem;color:#F8FAFC;margin-top:2px;">Mise à jour système Android requise (ta partie est conservée).</div>
            </div>
            <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="background:#FFD700;color:#0F172A;text-decoration:none;border-radius:12px;padding:7px 11px;font-size:0.76rem;font-weight:900;flex-shrink:0;">Installer</a>
            <button type="button" id="ota-dismiss-btn" aria-label="Fermer" style="background:transparent;border:none;color:#CBD5E1;font-size:1.2rem;cursor:pointer;padding:0 3px;">&times;</button>
        `;
        banner.querySelector('#ota-dismiss-btn')?.addEventListener('click', () => banner.remove());
        document.body.appendChild(banner);
    }

    async function checkAndDownloadOta(force = false) {
        if (!isNativeOtaEnv() || !navigator.onLine) return;
        if (isCheckingOta || pendingBundle) return;
        const now = Date.now();
        if (!force && lastCheckAt > 0 && (now - lastCheckAt) < CHECK_COOLDOWN_MS) return;

        isCheckingOta = true;
        lastCheckAt = now;
        const updater = getUpdaterPlugin();

        try {
            const localVersion = await readLocalBundleVersion(updater);
            const res = await fetch(`${OTA_MANIFEST_URL}?t=${now}`, { cache: 'no-store' });
            if (!res.ok) return;

            const remote = await res.json();
            if (!remote || !remote.version || !Array.isArray(remote.manifest) || remote.manifest.length === 0) {
                return;
            }

            if (!isVersionNewer(remote.version, localVersion)) {
                return; // Déjà à jour !
            }

            // Vérifier si la mise à jour exige une version native Android plus récente
            if (Number(remote.minNativeVersionCode) > NATIVE_VERSION_CODE) {
                showNativeApkRequiredBanner(remote.version, remote.apkDownloadUrl);
                return;
            }

            // Éviter de retélécharger en boucle si la version a échoué durant cette session
            try {
                if (sessionStorage.getItem('dabali_ota_failed_ver') === remote.version) return;
            } catch (_) {}

            console.log(`[Dabali OTA] Nouvelle version ${remote.version} détectée (locale: ${localVersion}). Téléchargement delta silencieux...`);

            // Téléchargement DELTA natif : seuls les fichiers dont le SHA-256 diffère sont téléchargés !
            const bundle = await updater.download({
                url: OTA_MANIFEST_URL,
                version: remote.version,
                manifest: remote.manifest
            });

            if (!bundle || !bundle.id) return;
            pendingBundle = bundle;

            // Programme l'activation automatique dès la prochaine fermeture/mise en arrière-plan (style WhatsApp !)
            await updater.next({ id: bundle.id });
            console.log(`[Dabali OTA] Bundle v${remote.version} (${bundle.id}) prêt et programmé !`);

            // Propose aussi au joueur de l'appliquer en 1 clic s'il ne veut pas attendre le prochain lancement
            showOtaReadyBanner(remote.version, remote.notes, async () => {
                try {
                    if (typeof window.saveGameState === 'function') {
                        window.saveGameState();
                    }
                } catch (_) {}
                try {
                    await updater.set({ id: bundle.id });
                } catch (err) {
                    console.warn('[Dabali OTA] Erreur set(), application reportée au prochain démarrage:', err);
                }
            });
        } catch (err) {
            console.warn('[Dabali OTA] Vérification/téléchargement ignoré (réseau ou reprise plus tard):', err);
            try {
                sessionStorage.setItem('dabali_ota_failed_ver', '1');
            } catch (_) {}
        } finally {
            isCheckingOta = false;
        }
    }

    async function initDabaliOta() {
        if (!isNativeOtaEnv()) return;
        const updater = getUpdaterPlugin();

        // CRITIQUE : confirme à Android que le bundle actuel a bien démarré (anti-crash rollback)
        try {
            await updater.notifyAppReady();
            console.log('[Dabali OTA] notifyAppReady() confirmé.');
        } catch (e) {
            console.warn('[Dabali OTA] notifyAppReady warning:', e);
        }

        // Laisse le jeu s'afficher fluidement puis vérifie en silence après 4s
        setTimeout(() => checkAndDownloadOta(true), 4000);

        // Revérifie silencieusement quand le joueur revient sur l'application ou retrouve Internet
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                checkAndDownloadOta(false);
            }
        });
        window.addEventListener('online', () => checkAndDownloadOta(true));
    }

    window.DabaliOTA = {
        checkNow: () => checkAndDownloadOta(true),
        isVersionNewer,
        parseSemver
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initDabaliOta);
    } else {
        initDabaliOta();
    }
})();
