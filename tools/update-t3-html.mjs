import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const sectors = [
  'ahuntsic-cartierville', 'anjou-saint-leonard', 'cdn-cote-saint-luc', 'lachine-lasalle',
  'laval', 'le-plateau-mont-royal', 'le-sud-ouest', 'longueuil',
  'mercier-hochelaga-maisonneuve', 'ndg-montreal-ouest', 'ouest-de-lile',
  'outremont-westmount-vmr', 'repentigny', 'rosemont-la-petite-patrie', 'saint-laurent',
  'vaudreuil-soulanges', 'verdun-ile-des-soeurs', 'ville-marie',
  'villeray-saint-michel-parc-extension',
];
const pageCodes = ['02a22', '03i33', '04m44', '05c55', 'o1a11'];

const files = [];
for (const sector of sectors) {
  files.push(path.join(root, 'secteurs', sector, 'index.html'));
  files.push(path.join(root, 'en', 'secteurs', sector, 'index.html'));
  for (const code of pageCodes) {
    files.push(path.join(root, sector, code, 'index.html'));
    files.push(path.join(root, 'en', sector, code, 'index.html'));
  }
}

const aliases = ['verdun', 'ile-des-soeurs', 'ouest-de-lile-nord', 'ouest-de-lile-sud'];
for (const sector of aliases) {
  files.push(path.join(root, 'secteurs', sector, 'index.html'));
  files.push(path.join(root, 'en', 'secteurs', sector, 'index.html'));
  for (const code of pageCodes) {
    files.push(path.join(root, sector, code, 'index.html'));
    files.push(path.join(root, 'en', sector, code, 'index.html'));
  }
}

const replacements = [
  [/2e trimestre 2026/g, '3e trimestre 2026'],
  [/2e trimestre/g, '3e trimestre'],
  [/T2 2026/g, 'T3 2026'],
  [/ventes au T2/g, 'ventes au T3'],
  [/sales in Q2/g, 'sales in Q3'],
  [/Q2 2026/g, 'Q3 2026'],
  [/Second quarter 2026/g, 'Third quarter 2026'],
  [/second quarter 2026/g, 'third quarter 2026'],
  [/2nd quarter 2026/g, '3rd quarter 2026'],
  [/données vérifiées le (?:11|12|13) août 2026/g, 'données vérifiées le 11 décembre 2026'],
  [/Données vérifiées le (?:11|12|13) août 2026/g, 'Données vérifiées le 11 décembre 2026'],
  [/data verified (?:August|Aug\.) (?:11|12|13), 2026/gi, 'data verified December 11, 2026'],
  [/consulté le (?:11|12|13) août 2026/g, 'consulté le 11 décembre 2026'],
  [/accessed (?:August|Aug\.) (?:11|12|13), 2026/gi, 'accessed December 11, 2026'],
];

let changed = 0;
const missing = [];
for (const file of files) {
  if (!fs.existsSync(file)) {
    missing.push(path.relative(root, file));
    continue;
  }
  const before = fs.readFileSync(file, 'utf8');
  let after = before;
  for (const [pattern, replacement] of replacements) after = after.replace(pattern, replacement);
  if (/data-market-stat=/.test(after) && !/data-market-data=/.test(after)) {
    const relative = path.relative(root, file).replaceAll('\\', '/');
    const marketPath = relative.includes('/laval/') || relative.startsWith('laval/') || relative === 'secteurs/laval/index.html'
      ? '/data/laval-market-data.json'
      : relative.includes('/vaudreuil-soulanges/') || relative.startsWith('vaudreuil-soulanges/') || relative === 'secteurs/vaudreuil-soulanges/index.html'
        ? '/data/vaudreuil-soulanges-market.json'
        : null;
    if (marketPath) after = after.replace(/(<body\b[^>]*)(>)/, `$1 data-market-data="${marketPath}"$2`);
  }
  if (after !== before) {
    fs.writeFileSync(file, after);
    changed += 1;
  }
}

console.log(JSON.stringify({ expected: files.length, changed, missing }, null, 2));
