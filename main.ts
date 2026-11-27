// Gobble Dash — Turkey Escape: the hand-in program (Node 22, stdlib only).
//
// The game is plain static files under game/ (index.html plus its ES
// modules, no library, no network request at all), and this program is
// what hands it to the grader: it copies game/ and screenshots/ from
// beside this file into the output directory and writes dossier.json
// there with the vendored make.fun library, so the judge can read the
// game from the dossier alone.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Run it twice into two directories: the bytes must come out identical.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fail loudly, before copying anything, when the game folder is missing:
// a half-written /output is worse than no output at all.
if (!existsSync(join(repoRoot, 'game', 'index.html'))) {
  throw new Error('game/index.html is missing next to main.ts; nothing to hand in');
}

// game/ goes over whole, and screenshots/ beside it when it exists.
mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The caps mirror the gate's own limits, so a repo that passes here
// passes there: at most 4 screenshots of 256 KiB, at most 993 files
// and 48 MiB under game/, no path under game/ over 1000 bytes.
writeFileSync(
  join(outputDir, 'dossier.json'),
  buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
