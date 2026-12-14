// Ember Isles Tactics hand-in program (Node 22, standard library only).
// The game itself is the game/ folder beside this file: static files a
// desktop browser plays offline, starting at game/index.html. This
// program copies game/ and screenshots/ into the output directory and
// writes dossier.json there with the vendored make.fun library, which
// is the summary the judge reads. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game locally with `node serve.ts`, then open the printed URL.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Caps mirror the scorer's reference gate: 160 KiB of dossier text, at
// most 4 screenshots of 256 KiB each, and a game tree that leaves room
// for screenshots/ and dossier.json under the platform output cap.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`Ember Isles Tactics: dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`Ember Isles Tactics: no dossier.json written: ${err.message}`);
  console.error('Fix the named file, then run this program again before submitting.');
  process.exitCode = 1;
}
