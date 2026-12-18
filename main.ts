// Lantern Ledger's hand-in (Node 22, standard library only). The game is game/: static files a
// desktop browser opens offline (index.html, its CSS and ES modules; no library, no network). This
// program copies game/ and screenshots/ into the output directory and writes dossier.json there
// with the kit's unchanged vendor/makefun-game.ts, which the judge reads.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts      (the grader uses /output)
//
// Before building, it checks the screenshots against the gate's rules (3–4 PNG/JPEG, ≤256 KiB,
// long side ≤1280, short side ≥480) so a bad image is named here rather than refused later.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The scorer's caps for a game entry (the same numbers the gate uses). */
const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const SHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** Width and height of a PNG or JPEG from its header bytes, or null when it is neither. */
function imageSize(bytes: Buffer): { width: number; height: number; kind: string } | null {
  if (bytes.length > 24 && bytes.readUInt32BE(0) === 0x89504e47) {
    return { kind: 'png', width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) return null;
      const marker = bytes[offset + 1];
      const length = bytes.readUInt16BE(offset + 2);
      const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isFrame) return { kind: 'jpeg', height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
      offset += 2 + length;
    }
  }
  return null;
}

/** Every way the screenshots break the gate's screenshot row, one line each. */
function screenshotProblems(dir: string): string[] {
  const problems: string[] = [];
  const names = readdirSync(dir).filter((name) => !name.startsWith('.')).sort();
  if (names.length < 3 || names.length > 4) problems.push(`screenshots/ holds ${names.length} images (3 to 4 wanted)`);
  for (const name of names) {
    const path = join(dir, name);
    if (!SHOT_NAME.test(name)) problems.push(`screenshots/${name}: name must be letters, digits and . _ -`);
    const bytes = readFileSync(path);
    if (bytes.length > 262144) problems.push(`screenshots/${name}: ${bytes.length} bytes (max 262144)`);
    const size = imageSize(bytes);
    if (!size) {
      problems.push(`screenshots/${name}: not a PNG or JPEG`);
      continue;
    }
    const long = Math.max(size.width, size.height);
    const short = Math.min(size.width, size.height);
    if (long > 1280 || short < 480) problems.push(`screenshots/${name}: ${size.width}×${size.height} (long side ≤1280, short side ≥480)`);
  }
  return problems;
}

/** Copy the game and its screenshots into the output directory, fresh each run. */
function stageOutput(): void {
  mkdirSync(outputDir, { recursive: true });
  for (const part of ['game', 'screenshots']) {
    rmSync(join(outputDir, part), { recursive: true, force: true });
    cpSync(join(repoDir, part), join(outputDir, part), { recursive: true });
  }
  rmSync(join(outputDir, 'dossier.json'), { force: true });
}

function main(): void {
  const problems = screenshotProblems(join(repoDir, 'screenshots'));
  if (!statSync(join(repoDir, 'game', 'index.html')).isFile()) problems.push('game/index.html is missing');
  if (problems.length > 0) {
    console.error(`main.ts: not handed in:\n  ${problems.join('\n  ')}`);
    process.exitCode = 1;
    return;
  }
  stageOutput();
  try {
    writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, GATE_CAPS));
  } catch (error) {
    if (!(error instanceof DossierError)) throw error;
    console.error(`main.ts: buildDossier refused the entry: ${error.message}`);
    process.exitCode = 1;
  }
}

main();
