// Entry point for the token-radar-01 hand-in (Node 22, standard library only).
//
// One run turns the sealed snapshot into everything the judge inspects: the ranked board, the data the
// static dashboard reads, a copy of dashboard/ and screenshots/, and finally the dossier built from that
// output directory. The model itself lives in lib/model.ts; the dossier reader is vendored unchanged in
// vendor/makefun-board.ts. This file only wires the pieces together.
//
// Run it outside the grader by pointing the environment at a writable directory:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

// The scorer's limits: the text cap trims the dossier, every other cap only rejects.
const TEXT_MAX_BYTES = 65536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524288 };
const DASHBOARD_CAPS = { max_files: 400, max_bytes: 4194304 };

// A screenshot name the dossier accepts: a letter, digit or underscore first, then up to 127 more
// letters, digits, dots, dashes or underscores.
const SCREENSHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** Read --flag value or --flag=value from argv, otherwise fall back. */
function flagValue(flag: string, fallback: string): string {
  const exact = process.argv.indexOf(`--${flag}`);
  if (exact !== -1 && exact + 1 < process.argv.length) return process.argv[exact + 1]!;
  const inline = process.argv.find((entry) => entry.startsWith(`--${flag}=`));
  return inline === undefined ? fallback : inline.slice(flag.length + 3);
}

/** A snapshot file path: a .json argument is the file, anything else is a directory holding one. */
function resolveSnapshot(input: string): string {
  return input.endsWith('.json') ? input : join(input, 'snapshot.json');
}

/** Copy the regular files directly inside `source` to `target`; dot names are ignored. */
function copyDirectoryFiles(source: string, target: string): string[] {
  if (!existsSync(source)) return [];
  mkdirSync(target, { recursive: true });
  const copied: string[] = [];
  for (const entry of readdirSync(source)) {
    if (entry.startsWith('.')) continue;
    const sourceFile = join(source, entry);
    if (!statSync(sourceFile).isFile()) continue;
    copyFileSync(sourceFile, join(target, entry));
    copied.push(entry);
  }
  return copied;
}

/** Write the board, the dashboard data and the dossier, then report what was produced. */
function main(): void {
  const root = fileURLToPath(new URL('.', import.meta.url));
  const inputFile = resolveSnapshot(flagValue('input', '/input'));
  if (!existsSync(inputFile)) {
    process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input\n`);
    process.exit(2);
  }

  const outputDir = flagValue('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
  const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
  const { board, radar } = buildRadar(snapshot);
  const issue = boardIssue(board, snapshot);
  if (issue !== null) {
    process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`);
    process.exit(1);
  }

  mkdirSync(outputDir, { recursive: true });
  writeFileSync(join(outputDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
  writeFileSync(join(outputDir, 'data.js'), dataScript(radar));

  copyDirectoryFiles(join(root, 'dashboard'), join(outputDir, 'dashboard'));
  const screenshots = copyDirectoryFiles(join(root, 'screenshots'), join(outputDir, 'screenshots'));
  if (screenshots.length < 3) {
    process.stderr.write(`token radar: screenshots/ holds ${screenshots.length} image${screenshots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view\n`);
    process.exit(1);
  }
  for (const name of screenshots) {
    if (!SCREENSHOT_NAME.test(name)) {
      process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
      process.exit(1);
    }
  }

  // The dossier comes last: the scorer recomputes it from this output directory and compares bytes.
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: DASHBOARD_CAPS }));

  process.stdout.write(
    `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)\n` +
      `token radar: wrote ${join(outputDir, 'board.json')}, ${join(outputDir, 'data.js')}, ${join(outputDir, 'dashboard')} (3 files), ${join(outputDir, 'screenshots')} (${screenshots.length} images) and ${join(outputDir, 'dossier.json')}\n`,
  );
}

main();
