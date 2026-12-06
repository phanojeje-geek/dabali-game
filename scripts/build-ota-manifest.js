// Générateur automatique du Manifeste OTA Delta (SHA-256) pour Dabali Game
// Usage : npm run ota:build [-- --version 6.2.1 --notes "Description"]
// Zéro zip lourd, 100% auto-hébergé sur https://game.dabaligame.fun (Vercel)

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const GAME_DIR = path.join(ROOT, 'apps', 'game');
const VERSION_FILE = path.join(GAME_DIR, 'ota-version.json');
const MANIFEST_OUT = path.join(GAME_DIR, 'ota-manifest.json');
const PUBLIC_BASE_URL = 'https://game.dabaligame.fun';

const EXCLUDED_FILES = new Set([
  'vercel.json',
  'ota-manifest.json',
  '.DS_Store',
  'Thumbs.db'
]);

function parseCliArg(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx >= 0 && process.argv[idx + 1]) return process.argv[idx + 1].trim();
  return '';
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function walkFiles(dir, baseDir, results = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(baseDir, fullPath).replace(/\\/g, '/');
    if (entry.isDirectory()) {
      walkFiles(fullPath, baseDir, results);
    } else if (entry.isFile()) {
      if (EXCLUDED_FILES.has(relPath) || EXCLUDED_FILES.has(entry.name)) continue;
      results.push({ fullPath, relPath });
    }
  }
  return results;
}

function main() {
  if (!fs.existsSync(VERSION_FILE)) {
    throw new Error(`Fichier manquant : ${VERSION_FILE}`);
  }
  const versionCfg = JSON.parse(fs.readFileSync(VERSION_FILE, 'utf8'));
  const cliVersion = parseCliArg('--version');
  const cliNotes = parseCliArg('--notes');

  if (cliVersion) versionCfg.version = cliVersion;
  if (cliNotes) versionCfg.notes = cliNotes;
  if (cliVersion || cliNotes) {
    fs.writeFileSync(VERSION_FILE, JSON.stringify(versionCfg, null, 2) + '\n', 'utf8');
  }

  const files = walkFiles(GAME_DIR, GAME_DIR).sort((a, b) => a.relPath.localeCompare(b.relPath));
  let totalBytes = 0;

  const manifest = files.map(({ fullPath, relPath }) => {
    const stat = fs.statSync(fullPath);
    totalBytes += stat.size;
    const encodedPath = relPath.split('/').map(encodeURIComponent).join('/');
    return {
      file_name: relPath,
      file_hash: sha256File(fullPath),
      download_url: `${PUBLIC_BASE_URL}/${encodedPath}`
    };
  });

  const payload = {
    version: versionCfg.version || '6.2.0',
    minNativeVersionCode: Number(versionCfg.minNativeVersionCode) || 8,
    apkDownloadUrl: versionCfg.apkDownloadUrl || 'https://dabaligame.fun/#installer',
    notes: versionCfg.notes || 'Améliorations et correctifs Dabali Game.',
    releasedAt: new Date().toISOString(),
    fileCount: manifest.length,
    totalBytes,
    manifest
  };

  fs.writeFileSync(MANIFEST_OUT, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  const manifestKb = (fs.statSync(MANIFEST_OUT).size / 1024).toFixed(1);
  console.log(
    `[Dabali OTA] Manifeste v${payload.version} généré : ${manifest.length} fichiers indexés (SHA-256) -> ${MANIFEST_OUT} (${manifestKb} Ko)`
  );
}

main();
