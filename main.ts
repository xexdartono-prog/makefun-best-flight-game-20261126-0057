// Hand-in program for the Lintas Langit flight game entry (Node 22, standard library only).
//
// The game itself lives in game/ as plain static files: open game/index.html in a desktop
// browser and it plays offline with keyboard and mouse. This program's only job is to hand
// the game in: it copies game/ and screenshots/ into the output directory and writes
// dossier.json there with buildDossier from the vendored make.fun library, so the dossier
// the judge reads is exactly the one the library builds from the handed-in files.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Clear any earlier hand-in first, so a repeated run writes exactly the same bytes
// instead of leaving stale files behind for the dossier to trip over.
for (const stale of ['game', 'screenshots', 'dossier.json']) {
  rmSync(join(outputDir, stale), { recursive: true, force: true });
}

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The caps are the bounty's own: only text_max_bytes shapes the dossier bytes, the rest make
// this program refuse exactly what the scorer would refuse (over 4 screenshots, one over
// 256 KiB, over 993 entries in game/, over 48 MiB of game files, a path over 1000 bytes).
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
