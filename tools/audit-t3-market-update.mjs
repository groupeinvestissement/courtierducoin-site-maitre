import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const errors = [];
const warnings = [];

const marketFiles = fs.readdirSync(path.join(root, 'data')).filter((name) => /market.*\.json$/.test(name));
for (const name of marketFiles) {
  const file = path.join(root, 'data', name);
  let json;
  try { json = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { errors.push(`${name}: invalid JSON (${error.message})`); continue; }
  const raw = JSON.stringify(json);
  if (/T2 2026|2e trimestre 2026/.test(raw)) errors.push(`${name}: stale T2 label`);
  const period = json.snapshot?.period ?? json.period;
  if (period && !/T3 2026|3e trimestre 2026/.test(period)) errors.push(`${name}: unexpected period ${period}`);
  const sources = [...raw.matchAll(/https:\/\/www\.centris\.ca\/fr\/outils\/statistiques-immobilieres\/[^"\\]+/g)].map((m) => m[0]);
  if (name !== 'rosemont-la-petite-patrie-market-data.json' && sources.length === 0 && name !== 'ahuntsic-cartierville-market-data.json') {
    warnings.push(`${name}: no Centris URL found`);
  }
}

const htmlFiles = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['.git', 'assets', 'sources', 'output', 'qa', 'reports'].includes(entry.name)) continue;
      walk(full);
    } else if (entry.name === 'index.html') htmlFiles.push(full);
  }
};
walk(root);

let pagesWithMarketData = 0;
let pagesWithStats = 0;
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  if (/T2 2026|Q2 2026|2e trimestre 2026|second quarter 2026|ventes au T2|sales in Q2/i.test(html)) {
    errors.push(`${path.relative(root, file)}: stale T2/Q2 label`);
  }
  const marketPath = html.match(/data-market-data="([^"]+)"/)?.[1];
  if (marketPath) {
    pagesWithMarketData += 1;
    const target = path.join(root, marketPath.replace(/^\//, ''));
    if (!fs.existsSync(target)) errors.push(`${path.relative(root, file)}: missing ${marketPath}`);
  }
  if (/data-market-stat=/.test(html)) {
    pagesWithStats += 1;
    if (!marketPath) errors.push(`${path.relative(root, file)}: data-market-stat without data-market-data`);
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  marketFiles: marketFiles.length,
  htmlFiles: htmlFiles.length,
  pagesWithMarketData,
  pagesWithStats,
  errors,
  warnings,
};
fs.mkdirSync(path.join(root, 'qa'), { recursive: true });
fs.writeFileSync(path.join(root, 'qa', 't3-market-audit-report.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
if (errors.length) process.exitCode = 1;
