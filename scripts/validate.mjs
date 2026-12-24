import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const fail = (message) => { console.error('FAIL: ' + message); process.exitCode = 1; };
const pass = (message) => console.log('PASS: ' + message);

const packageJson = JSON.parse(read('package.json'));
if (!/^\d+\.\d+\.\d+$/.test(packageJson.version)) {
  fail('Invalid package version: ' + packageJson.version);
}
const [releaseMajor, releaseMinor, releasePatch] = packageJson.version.split('.');
const displayVersion = releaseMajor + '.' + releaseMinor;
const expectedBuild = releaseMajor.padStart(2, '0');
const html = read('index.html');

const pageTitle = html.match(/<title>(.*?)<\/title>/i)?.[1] || '';
if (!pageTitle.includes('LOVE.EXE ' + packageJson.version)) {
  fail('HTML title does not match package version ' + packageJson.version);
} else pass('HTML title matches release ' + packageJson.version);

const visibleVersions = [...html.matchAll(/\bVERSION\s+(\d+\.\d+)\b/g)].map((match) => match[1]);
if (!visibleVersions.length || visibleVersions.some((version) => version !== displayVersion)) {
  fail('Visible version labels must match ' + displayVersion + '; found: ' + (visibleVersions.join(', ') || 'none'));
} else pass('Visible version labels match ' + displayVersion);

if (!html.includes('LOCAL-FIRST · BUILD ' + expectedBuild)) {
  fail('Desktop widget build label must match BUILD ' + expectedBuild);
} else pass('Desktop widget build label matches BUILD ' + expectedBuild);

const uiCss = read('ui-enhancements.css');
if (!uiCss.startsWith('/* LOVE.EXE ' + displayVersion + ' —')) {
  fail('UI enhancement stylesheet header must match release ' + displayVersion);
} else pass('UI enhancement stylesheet header matches ' + displayVersion);

const swVersion = 'love-exe-shell-v' + releaseMajor + '-' + releaseMinor + '-' + releasePatch;
const sw = read('service-worker.js');
if (!sw.includes("const CACHE_NAME = '" + swVersion + "';")) {
  fail('Service Worker cache name must be ' + swVersion);
} else pass('Service Worker cache is versioned for ' + packageJson.version);

for (const requiredPath of ['playwright.config.js', 'tests/quality.spec.js', 'scripts/serve.mjs']) {
  if (!fs.existsSync(path.join(root, requiredPath))) fail('Browser test file missing: ' + requiredPath);
  else pass('Browser test file exists: ' + requiredPath);
}

const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]);
const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
if (duplicates.length) fail('Duplicate HTML IDs: ' + [...new Set(duplicates)].join(', '));
else pass('HTML IDs are unique (' + ids.length + ' IDs)');

const references = [...html.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)].map((match) => match[1]);
const missing = [];
for (const ref of references) {
  if (/^(?:[a-z]+:|\/\/|#|data:)/i.test(ref)) continue;
  const localPath = decodeURIComponent(ref.split(/[?#]/, 1)[0]);
  if (localPath && !fs.existsSync(path.join(root, localPath))) missing.push(ref);
}
if (missing.length) fail('Missing local HTML assets: ' + missing.join(', '));
else pass('All local HTML resource references exist');

const manifest = JSON.parse(read('manifest.webmanifest'));
const manifestIcons = manifest.icons || [];
const missingIcons = manifestIcons.filter((icon) => !fs.existsSync(path.join(root, icon.src)));
if (missingIcons.length) fail('Missing manifest icons: ' + missingIcons.map((icon) => icon.src).join(', '));
else pass('Manifest icons exist (' + manifestIcons.length + ')');

for (const requirement of [
  { size: '192x192', width: 192 },
  { size: '512x512', width: 512 }
]) {
  const icon = manifestIcons.find((entry) => entry.type === 'image/png' && entry.sizes === requirement.size);
  if (!icon) {
    fail('Manifest must include a PNG icon sized ' + requirement.size);
    continue;
  }
  const iconPath = path.join(root, icon.src);
  if (!fs.existsSync(iconPath)) continue;
  try {
    const png = fs.readFileSync(iconPath);
    const signature = png.subarray(0, 8).toString('hex');
    if (signature !== '89504e470d0a1a0a') throw new Error('Invalid PNG signature');
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    if (width !== requirement.width || height !== requirement.width) {
      fail('Icon ' + icon.src + ' declares ' + requirement.size + ', but image is ' + width + 'x' + height);
    } else pass('PNG icon dimensions verified: ' + icon.src + ' (' + width + 'x' + height + ')');
  } catch (error) {
    fail('Could not validate PNG icon ' + icon.src + ': ' + error.message);
  }
}
const svgIcon = manifestIcons.find((entry) => entry.type === 'image/svg+xml');
if (svgIcon && fs.existsSync(path.join(root, svgIcon.src))) pass('SVG manifest icon exists');

const shellBlock = sw.match(/const APP_SHELL = \[([\s\S]*?)\];/);
if (!shellBlock) fail('Could not find APP_SHELL in service-worker.js');
else {
  const shell = [...shellBlock[1].matchAll(/['"]([^'"]+)['"]/g)].map((match) => match[1]);
  const missingShell = shell.filter((entry) => !fs.existsSync(path.join(root, entry.replace(/^\.\//, ''))));
  if (missingShell.length) fail('Missing Service Worker app-shell files: ' + missingShell.join(', '));
  else pass('Service Worker app-shell files exist (' + shell.length + ' files)');
}

for (const [file, marker] of [
  ['index.html', 'id="app-creator"'],
  ['index.html', 'id="timelineList"'],
  ['index.html', 'id="creatorTimelineForm"'],
  ['index.html', 'id="creatorTabTimeline"'],
  ['index.html', 'role="tabpanel" aria-labelledby="creatorTabTimeline"'],
  ['index.html', 'id="creatorMemoryForm"'],
  ['index.html', 'id="creatorLetterForm"'],
  ['index.html', 'href="creator-studio.css"'],
  ['index.html', 'VERSION 6.0'],
  ['index.html', 'LOCAL-FIRST · BUILD 06'],
  ['app.js', 'version: 3'],
  ['app.js', "appVersion: '6.0.1'"],
  ['app.js', 'Memory card order updated.']
]) {
  if (!read(file).includes(marker)) fail('Required feature marker missing: ' + marker);
  else pass('Feature marker present: ' + marker);
}

if (process.exitCode) process.exit(process.exitCode);
console.log('LOVE.EXE repository validation complete.');
