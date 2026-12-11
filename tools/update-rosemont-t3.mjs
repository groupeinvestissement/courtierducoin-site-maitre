import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const extracted = JSON.parse(fs.readFileSync(path.join(root, 'sources', 'centris-t3-2026.json'), 'utf8'));
const record = extracted.records.find((item) => item.sourceFile === 'extra-montreal-rosemont-la-petite-patrie.html');
if (!record) throw new Error('Rosemont T3 source record missing');

const market = {
  region: {
    key: 'rosemont-la-petite-patrie', publicName: 'Rosemont–La Petite-Patrie',
    canonical: 'https://www.courtierducoin.ca/secteurs/rosemont-la-petite-patrie/',
    marketingHost: 'rosemont.courtierducoin.ca',
  },
  snapshot: {
    period: 'T3 2026', rollingPeriod: 'Cumul des 4 derniers trimestres',
    accessedAt: '2026-12-11',
    geography: 'Montréal (Rosemont/La Petite-Patrie), publiée par Centris',
    granularityNote: "Les données couvrent l’arrondissement de Rosemont–La Petite-Patrie. Elles ne décrivent ni une rue ni une propriété précise. Les valeurs masquées pour volume insuffisant restent nulles.",
  },
  residential: record.residential,
  singleFamily: record.singleFamily,
  condo: record.condo,
  plex2to5: record.plex2to5,
  sources: [{
    id: 'centris-rosemont-t3-2026', publisher: 'Centris',
    title: 'Montréal (Rosemont/La Petite-Patrie) — statistiques immobilières',
    url: record.sourceUrl, period: 'T3 2026 et cumul des 4 derniers trimestres',
    accessedAt: '2026-12-11', supports: ['residential', 'singleFamily', 'condo', 'plex2to5'],
  }],
  rules: { missingValue: null, noCombinedMedian: true, notAnAutomatedValuation: true, visibleStatisticsMustResolveFromThisFile: true },
};
fs.writeFileSync(path.join(root, 'data', 'rosemont-la-petite-patrie-market-data.json'), `${JSON.stringify(market, null, 2)}\n`);

const sourceFr = '<small class="source">Source : <a href="https://www.centris.ca/fr/outils/statistiques-immobilieres/montreal-ile/montreal-rosemont-la-petite-patrie" rel="noopener">Centris — Rosemont/La Petite-Patrie, 3e trimestre 2026</a>. Variations comparées au même trimestre de 2025. « Donnée T3 non publiée » signifie que Centris masque la statistique lorsque le nombre de transactions est insuffisant.</small>';
const sourceEn = '<small class="source">Source: <a href="https://www.centris.ca/en/tools/real-estate-statistics/montreal-island/montreal-rosemont-la-petite-patrie" rel="noopener">Centris — Rosemont/La Petite-Patrie, Q3 2026</a>. Changes are compared with the same quarter of 2025. “Q3 data not published” means Centris suppresses the statistic when transaction volume is insufficient.</small>';

const sectionsFr = {
  landing: `<section class="rm-section stats"><p class="rm-kicker dark">Centris · données vérifiées le 11 décembre 2026</p><h2>Le marché immobilier de Rosemont–La Petite-Patrie en chiffres</h2><p>Portrait du 3e trimestre 2026. Ces données décrivent le marché de l’arrondissement et ne remplacent pas l’analyse d’une propriété précise.</p><div class="stat-grid"><article><small>Total résidentiel</small><strong>209</strong><b>ventes · −23 %</b><span>451 nouvelles inscriptions (+8 %)</span><span>421 inscriptions en vigueur (+22 %)</span></article><article><small>Copropriétés</small><strong>125</strong><b>ventes · −17 %</b><span>Prix médian : 563 200 $ (0 %)</span><span>Délai moyen : 40 jours</span></article><article><small>Plex · 2 à 5 logements</small><strong>65</strong><b>ventes · −24 %</b><span>Prix médian : 950 000 $ (+1 %)</span><span>Délai moyen : 39 jours</span></article><article><small>Unifamiliales</small><strong>19</strong><b>ventes</b><span>Prix médian : Donnée T3 non publiée</span><span>Délai moyen : Donnée T3 non publiée</span></article></div><p>La copropriété représente la majorité des transactions du trimestre. Une maison, un condo et un plex ne doivent donc pas être analysés avec la même grille.</p>${sourceFr}</section>`,
  house: `<section class="rm-section stats" data-observe="maison_stats_view"><p class="rm-kicker dark">Centris • 3e trimestre 2026</p><h2>Le marché des maisons à Rosemont–La Petite-Patrie</h2><p>Un portrait du 3e trimestre 2026 pour situer le marché unifamilial. Ces données ne constituent pas une estimation de votre maison.</p><div class="stat-grid"><article><strong>19</strong><b>ventes de maisons</b><span>Variation T3 non publiée</span></article><article><strong>Donnée T3 non publiée</strong><b>prix médian</b></article><article><strong>40</strong><b>inscriptions en vigueur</b><span>−2 % sur un an</span></article><article><strong>Donnée T3 non publiée</strong><b>délai moyen de vente</b></article></div><aside>Cumul des 4 derniers trimestres : 102 ventes • Prix médian : 1 103 250 $ • Délai moyen : 39 jours</aside><p>Le nombre de ventes de maisons demeure limité. Centris masque donc le prix médian et le délai du trimestre; aucune valeur T2 n’est recyclée.</p>${sourceFr}</section>`,
  condo: `<section class="rm-section stats" data-observe="condo_stats_view"><p class="rm-kicker dark">Centris • 3e trimestre 2026</p><h2>Le marché des condos à Rosemont–La Petite-Patrie</h2><p>Un portrait du 3e trimestre 2026 pour situer le marché des copropriétés. Ces données ne constituent pas une estimation de votre unité.</p><div class="stat-grid"><article><strong>125</strong><b>ventes de condos</b><span>−17 % sur un an</span></article><article><strong>563 200 $</strong><b>prix médian</b><span>0 % sur un an</span></article><article><strong>240</strong><b>inscriptions en vigueur</b><span>+37 % sur un an</span></article><article><strong>40 jours</strong><b>délai moyen de vente</b><span>+5 jours sur un an</span></article></div><aside>Cumul des 4 derniers trimestres : 676 ventes • Prix médian : 560 475 $ • Délai moyen : 37 jours</aside>${sourceFr}</section>`,
  plex: `<section class="rm-section stats investor-stats"><p class="rm-kicker dark">Centris · 3e trimestre 2026</p><h2>Le marché des plex à Rosemont–La Petite-Patrie</h2><p>Ces chiffres donnent le contexte du marché; ils ne remplacent pas l’analyse d’un immeuble précis.</p><div class="stat-grid"><article><strong>65</strong><b>ventes de plex</b><span>−24 % sur un an</span></article><article><strong>950 000 $</strong><b>prix médian</b><span>+1 % sur un an</span></article><article><strong>140</strong><b>inscriptions en vigueur</b><span>+9 % sur un an</span></article><article><strong>39 jours</strong><b>délai moyen de vente</b><span>+3 jours sur un an</span></article></div><aside>Cumul des 4 derniers trimestres : 339 ventes • Prix médian : 986 625 $ • Délai moyen : 45 jours</aside>${sourceFr}</section>`,
};

const sectionsEn = {
  house: `<section class="rm-section stats" data-observe="maison_stats_view"><p class="rm-kicker dark">Centris • Q3 2026</p><h2>Rosemont–La Petite-Patrie single-family home market</h2><p>Q3 2026 context for the single-family market. These figures are not an appraisal of your home.</p><div class="stat-grid"><article><strong>19</strong><b>home sales</b><span>Q3 change not published</span></article><article><strong>Q3 data not published</strong><b>median price</b></article><article><strong>40</strong><b>active listings</b><span>−2% year over year</span></article><article><strong>Q3 data not published</strong><b>average days on market</b></article></div><aside>Last 4 quarters: 102 sales • Median price: $1,103,250 • Average days on market: 39</aside>${sourceEn}</section>`,
  condo: `<section class="rm-section stats" data-observe="condo_stats_view"><p class="rm-kicker dark">Centris • Q3 2026</p><h2>Rosemont–La Petite-Patrie condominium market</h2><p>Q3 2026 context for condominiums. These figures are not an appraisal of your unit.</p><div class="stat-grid"><article><strong>125</strong><b>condo sales</b><span>−17% year over year</span></article><article><strong>$563,200</strong><b>median price</b><span>0% year over year</span></article><article><strong>240</strong><b>active listings</b><span>+37% year over year</span></article><article><strong>40 days</strong><b>average days on market</b><span>+5 days year over year</span></article></div><aside>Last 4 quarters: 676 sales • Median price: $560,475 • Average days on market: 37</aside>${sourceEn}</section>`,
  plex: `<section class="rm-section stats investor-stats"><p class="rm-kicker dark">Centris · Q3 2026</p><h2>Rosemont–La Petite-Patrie plex market</h2><p>These figures provide market context; they do not replace analysis of a specific income property.</p><div class="stat-grid"><article><strong>65</strong><b>plex sales</b><span>−24% year over year</span></article><article><strong>$950,000</strong><b>median price</b><span>+1% year over year</span></article><article><strong>140</strong><b>active listings</b><span>+9% year over year</span></article><article><strong>39 days</strong><b>average days on market</b><span>+3 days year over year</span></article></div><aside>Last 4 quarters: 339 sales • Median price: $986,625 • Average days on market: 45</aside>${sourceEn}</section>`,
};

const replaceSection = (relative, replacement) => {
  const file = path.join(root, relative);
  let html = fs.readFileSync(file, 'utf8');
  const pattern = /<section class="rm-section stats(?: investor-stats)?"[^>]*>[\s\S]*?<\/section>/;
  if (!pattern.test(html)) throw new Error(`Stats section missing: ${relative}`);
  html = html.replace(pattern, replacement);
  fs.writeFileSync(file, html);
};

replaceSection('secteurs/rosemont-la-petite-patrie/index.html', sectionsFr.landing);
replaceSection('rosemont-la-petite-patrie/04m44/index.html', sectionsFr.house);
replaceSection('rosemont-la-petite-patrie/05c55/index.html', sectionsFr.condo);
replaceSection('rosemont-la-petite-patrie/03i33/index.html', sectionsFr.plex);
{
  const file = path.join(root, 'rosemont-la-petite-patrie/o1a11/index.html');
  let html = fs.readFileSync(file, 'utf8');
  html = html.replace(
    /<section class="rm-section"><h2>Comprendre le rythme du marché selon votre propriété<\/h2>[\s\S]*?<\/section>/,
    `<section class="rm-section"><h2>Comprendre le rythme du marché selon votre propriété</h2><div class="card-grid three"><article><h3>Maison</h3><p>19 ventes • prix médian et délai : Donnée T3 non publiée</p></article><article><h3>Condo</h3><p>125 ventes • médiane 563 200 $ • délai moyen 40 jours</p></article><article><h3>Plex</h3><p>65 ventes • médiane 950 000 $ • délai moyen 39 jours</p></article></div>${sourceFr}</section>`,
  );
  fs.writeFileSync(file, html);
}

const narrativeFixes = new Map([
  ['secteurs/rosemont-la-petite-patrie/index.html', [
    [/Au 3e trimestre 2026, l’APCIQ indiquait 29 jours pour les copropriétés, 41 pour les unifamiliales et 43 pour les plex\./, 'Au 3e trimestre 2026, Centris indiquait 40 jours pour les copropriétés et 39 jours pour les plex. Le délai unifamilial T3 n’était pas publié en raison du faible volume.'],
  ]],
  ['rosemont-la-petite-patrie/05c55/index.html', [
    [/Au 3e trimestre 2026, l’APCIQ indiquait un délai moyen de 29 jours pour le secteur 13\./, 'Au 3e trimestre 2026, Centris indiquait un délai moyen de 40 jours pour les copropriétés de Rosemont–La Petite-Patrie.'],
  ]],
  ['rosemont-la-petite-patrie/03i33/index.html', [
    [/Au 3e trimestre 2026, l’APCIQ indiquait 43 jours en moyenne pour les plex du secteur 13 — Rosemont\./, 'Au 3e trimestre 2026, Centris indiquait 39 jours en moyenne pour les plex de Rosemont–La Petite-Patrie.'],
  ]],
]);
for (const [relative, fixes] of narrativeFixes) {
  const file = path.join(root, relative);
  let html = fs.readFileSync(file, 'utf8');
  for (const [pattern, replacement] of fixes) html = html.replace(pattern, replacement);
  fs.writeFileSync(file, html);
}

for (const relative of [
  'secteurs/rosemont-la-petite-patrie/index.html',
  'rosemont-la-petite-patrie/02a22/index.html', 'rosemont-la-petite-patrie/03i33/index.html',
  'rosemont-la-petite-patrie/04m44/index.html', 'rosemont-la-petite-patrie/05c55/index.html',
  'rosemont-la-petite-patrie/o1a11/index.html',
  'en/rosemont-la-petite-patrie/02a22/index.html', 'en/rosemont-la-petite-patrie/03i33/index.html',
  'en/rosemont-la-petite-patrie/04m44/index.html', 'en/rosemont-la-petite-patrie/05c55/index.html',
  'en/rosemont-la-petite-patrie/o1a11/index.html',
]) {
  const file = path.join(root, relative);
  let html = fs.readFileSync(file, 'utf8');
  html = html.replace(/(<body\b[^>]*)(>)/, (match, open, close) => open.includes('data-market-data=') ? match : `${open} data-market-data="/data/rosemont-la-petite-patrie-market-data.json"${close}`);
  fs.writeFileSync(file, html);
}

console.log('Updated Rosemont T3 statistics and linked the T3 JSON.');
