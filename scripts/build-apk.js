// Script cross-platform (Windows & Linux) pour synchroniser Capacitor et compiler l'APK sans Android Studio
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const ANDROID_DIR = path.join(ROOT, 'android');
const isWin = process.platform === 'win32';
const buildType = process.argv.includes('--release') ? 'assembleRelease' : 'assembleDebug';

const env = { ...process.env };
if (isWin && process.env.LOCALAPPDATA) {
  const defaultJdk = path.join(process.env.LOCALAPPDATA, 'Android', 'jdk-21');
  const defaultSdk = path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk');
  if (fs.existsSync(path.join(defaultJdk, 'bin', 'javac.exe'))) {
    env.JAVA_HOME = defaultJdk;
    env.PATH = `${path.join(defaultJdk, 'bin')};${env.PATH || ''}`;
  }
  if (fs.existsSync(defaultSdk)) {
    env.ANDROID_HOME = defaultSdk;
    env.ANDROID_SDK_ROOT = defaultSdk;
  }
}

console.log('[Dabali APK] 0/2 — Génération du manifeste OTA Delta (SHA-256)...');
const otaRes = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'build-ota-manifest.js')], {
  cwd: ROOT,
  env,
  stdio: 'inherit'
});
if (otaRes.status !== 0) {
  process.exit(otaRes.status || 1);
}

console.log('[Dabali APK] 1/2 — Synchronisation Capacitor (apps/game -> android)...');
const syncRes = spawnSync(isWin ? 'npx.cmd' : 'npx', ['cap', 'sync', 'android'], {
  cwd: ROOT,
  env,
  stdio: 'inherit',
  shell: isWin
});
if (syncRes.status !== 0) {
  process.exit(syncRes.status || 1);
}

console.log(`[Dabali APK] 2/2 — Compilation Gradle (${buildType})...`);
const gradlew = isWin ? 'gradlew.bat' : './gradlew';
const gradleRes = spawnSync(gradlew, [buildType, '--no-daemon'], {
  cwd: ANDROID_DIR,
  env,
  stdio: 'inherit',
  shell: isWin
});
if (gradleRes.status !== 0) {
  process.exit(gradleRes.status || 1);
}

const outSub = buildType === 'assembleRelease' ? 'release' : 'debug';
const apkDir = path.join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', outSub);
if (fs.existsSync(apkDir)) {
  const apks = fs.readdirSync(apkDir).filter(f => f.endsWith('.apk'));
  apks.forEach(f => {
    const full = path.join(apkDir, f);
    const mb = (fs.statSync(full).size / (1024 * 1024)).toFixed(2);
    console.log(`[Dabali APK] SUCCÈS -> ${full} (${mb} Mo)`);
  });
}
