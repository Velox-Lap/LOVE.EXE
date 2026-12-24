import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const fail = (message) => { console.error(`FAIL: ${message}`); process.exitCode = 1; };
const pass = (message) => console.log(`PASS: ${message}`);

const html = read('index.html');
const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]);
const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
if (duplicates.length) fail(`Duplicate HTML IDs: ${[...new Set(duplicates)].join(', ')}`);
else pass(`HTML IDs are unique (${ids.length} IDs)`);

const references = [...html.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)].map((match) => match[1]);
const missing = [];
for (const ref of references) {
  if (/^(?:[a-z]+:|\/\/|#|data:)/i.test(ref)) continue;
  const localPath = decodeURIComponent(ref.split(/[?#]/, 1)[0]);
  if (localPath && !fs.existsSync(path.join(root, localPath))) missing.push(ref);
}
if (missing.length) fail(`Missing local HTML assets: ${missing.join(', ')}`);
else pass('All local HTML resource references exist');

const manifest = JSON.parse(read('manifest.webmanifest'));
const missingIcons = (manifest.icons || []).filter((icon) => !fs.existsSync(path.join(root, icon.src)));
if (missingIcons.length) fail(`Missing manifest icons: ${missingIcons.map((icon) => icon.src).join(', ')}`);
else pass(`Manifest icons exist (${(manifest.icons || []).length})`);

const sw = read('service-worker.js');
const shellBlock = sw.match(/const APP_SHELL = \[([\s\S]*?)\];/);
if (!shellBlock) fail('Could not find APP_SHELL in service-worker.js');
else {
  const shell = [...shellBlock[1].matchAll(/['"]([^'"]+)['"]/g)].map((match) => match[1]);
  const missingShell = shell.filter((entry) => !fs.existsSync(path.join(root, entry.replace(/^\.\//, ''))));
  if (missingShell.length) fail(`Missing Service Worker app-shell files: ${missingShell.join(', ')}`);
  else pass(`Service Worker app-shell files exist (${shell.length} files)`);
}

for (const [file, marker] of [
  ['index.html','id="app-creator"'],
  ['index.html','id="timelineList"'],
  ['index.html','id="creatorTimelineForm"'],
  ['index.html','id="creatorMemoryForm"'],
  ['index.html','id="creatorLetterForm"'],
  ['index.html','href="creator-studio.css"'],
  ['app.js','version: 3']
]) {
  if (!read(file).includes(marker)) fail(`Required feature marker missing: ${marker}`);
  else pass(`Feature marker present: ${marker}`);
}

if (process.exitCode) process.exit(process.exitCode);
console.log('LOVE.EXE repository validation complete.');
