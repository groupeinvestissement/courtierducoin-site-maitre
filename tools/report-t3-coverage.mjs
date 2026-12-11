import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const marketFiles = fs.readdirSync(path.join(root, 'data')).filter((name) => /market.*\.json$/.test(name));
const rows = [];
const gaps = [];

const inspect = (label, data, source) => {
  const row = { sector: label, source, totalSales: data.residential?.quarter?.sales ?? null };
  for (const [key, labelFr] of [['singleFamily', 'Maison'], ['condo', 'Condo'], ['plex2to5', 'Plex']]) {
    const block = data[key]?.quarter;
    if (!block) continue;
    row[key] = {
      sales: block.sales ?? null,
      activeListings: block.activeListings ?? null,
      medianPrice: block.medianPrice ?? null,
      avgDaysOnMarket: block.avgDaysOnMarket ?? null,
    };
    for (const metric of ['medianPrice', 'avgDaysOnMarket']) {
      if (block[metric] === null || block[metric] === undefined) gaps.push({ sector: label, type: labelFr, metric, status: 'Donnée T3 non publiée' });
    }
  }
  rows.push(row);
};

for (const name of marketFiles) {
  const data = JSON.parse(fs.readFileSync(path.join(root, 'data', name), 'utf8'));
  if (data.references?.north && data.references?.south) {
    inspect('Ouest-de-l’Île — Nord (Pierrefonds-Roxboro)', data.references.north, name);
    inspect('Ouest-de-l’Île — Sud (Pointe-Claire)', data.references.south, name);
  } else if (data.anjou && data.saintLeonard) {
    inspect('Anjou', data.anjou, name); inspect('Saint-Léonard', data.saintLeonard, name);
  } else if (data.lachine && data.lasalle) {
    inspect('Lachine', data.lachine, name); inspect('LaSalle', data.lasalle, name);
  } else if (data.cdnNdgContext && data.coteSaintLuc) {
    inspect('CDN/NDG — contexte', data.cdnNdgContext, name); inspect('Côte-Saint-Luc', data.coteSaintLuc, name);
  } else if (data.residential) {
    inspect(data.region?.publicName ?? name.replace(/-market(?:-data)?\.json$/, ''), data, name);
  }
}

const report = { generatedAt: new Date().toISOString(), period: 'T3 2026', rows, gaps };
fs.writeFileSync(path.join(root, 'qa', 't3-market-coverage.json'), `${JSON.stringify(report, null, 2)}\n`);

let md = '# Couverture des statistiques immobilières — T3 2026\n\n';
md += 'Sources primaires : pages Centris officielles, consultées le 11 décembre 2026. Les variations sont comparées au même trimestre de 2025.\n\n';
md += '| Secteur / portée officielle | Ventes résidentielles | Maison (ventes / prix / délai) | Condo (ventes / prix / délai) | Plex (ventes / prix / délai) |\n|---|---:|---|---|---|\n';
const fmt = (v, kind) => v === null || v === undefined ? 'non publié' : kind === 'price' ? `${new Intl.NumberFormat('fr-CA').format(v).replace(/\u00a0/g, ' ')} $` : kind === 'days' ? `${v} j` : String(v);
for (const row of rows) {
  const cell = (v) => v ? `${fmt(v.sales)} / ${fmt(v.medianPrice, 'price')} / ${fmt(v.avgDaysOnMarket, 'days')}` : '—';
  md += `| ${row.sector} | ${fmt(row.totalSales)} | ${cell(row.singleFamily)} | ${cell(row.condo)} | ${cell(row.plex2to5)} |\n`;
}
md += `\n## Lacunes publiées\n\n${gaps.length} métriques trimestrielles de prix médian ou délai sont masquées par Centris pour volume insuffisant. Le site affiche « Donnée T3 non publiée » et ne recycle aucune valeur T2.\n\n`;
for (const gap of gaps) md += `- ${gap.sector} — ${gap.type} — ${gap.metric === 'medianPrice' ? 'prix médian' : 'délai moyen'} : ${gap.status}.\n`;
fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs', 'rapport-statistiques-t3-2026.md'), md);
console.log(`Wrote ${rows.length} coverage rows and ${gaps.length} gaps.`);
