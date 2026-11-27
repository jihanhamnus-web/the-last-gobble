// The Last Gobble — deterministic submission packager for make.fun (turkey-run-game-01).
// Copies static game/ and screenshots/ into /output (or MAKEFUN_OUTPUT_DIR) and emits dossier.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = path.dirname(fileURLToPath(import.meta.url));
const destDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const GATE_LIMITS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function packageEntry() {
  fs.mkdirSync(destDir, { recursive: true });

  const srcGame = path.join(repoRoot, 'game');
  const dstGame = path.join(destDir, 'game');
  fs.cpSync(srcGame, dstGame, { recursive: true });

  const srcShots = path.join(repoRoot, 'screenshots');
  const dstShots = path.join(destDir, 'screenshots');
  fs.mkdirSync(dstShots, { recursive: true });
  if (fs.existsSync(srcShots)) {
    fs.cpSync(srcShots, dstShots, { recursive: true });
  }

  const dossierJson = buildDossier(destDir, GATE_LIMITS);
  fs.writeFileSync(path.join(destDir, 'dossier.json'), dossierJson);
}

packageEntry();
