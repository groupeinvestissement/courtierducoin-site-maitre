import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const extracted = JSON.parse(fs.readFileSync(path.join(root, 'sources', 'centris-t3-2026.json'), 'utf8')).records;
const byUrl = new Map(extracted.map((record) => [record.sourceUrl, record]));

const url = {
  ahuntsic: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/montreal-ile/montreal-ahuntsic-cartierville',
  anjou: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/montreal-ile/montreal-anjou',
  saintLeonard: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/montreal-ile/montreal-saint-leonard',
  cdnNdg: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/province-de-quebec/montreal-cote-des-neiges-notre-dame-de-grace',
  coteSaintLuc: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/province-de-quebec/cote-saint-luc',
  montrealWest: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/montreal-ile/montreal-ouest',
  lachine: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/montreal-ile/montreal-lachine',
  lasalle: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/province-de-quebec/montreal-lasalle',
  laval: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/laval',
  plateau: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/montreal-ile/montreal-le-plateau-mont-royal',
  sudOuest: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/montreal-ile/montreal-le-sud-ouest',
  longueuil: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/monteregie/longueuil-le-vieux-longueuil',
  mercier: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/province-de-quebec/montreal-mercier-hochelaga-maisonneuve',
  outremont: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/montreal-ile/montreal-outremont',
  westmount: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/montreal-ile/westmount',
  montRoyal: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/montreal-ile/mont-royal',
  pierrefonds: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/province-de-quebec/montreal-pierrefonds-roxboro',
  pointeClaire: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/province-de-quebec/pointe-claire',
  repentigny: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/province-de-quebec/repentigny-repentigny',
  saintLaurent: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/montreal-ile/montreal-saint-laurent',
  vaudreuil: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/vaudreuil-soulanges',
  verdun: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/montreal-ile/montreal-verdun-ile-des-soeurs',
  villeMarie: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/montreal-ile/montreal-ville-marie',
  vsp: 'https://www.centris.ca/fr/outils/statistiques-immobilieres/montreal-ile/montreal-villeray-saint-michel-parc-extension',
};

const stats = (sourceUrl) => {
  const record = byUrl.get(sourceUrl);
  if (!record) throw new Error(`Missing extracted source: ${sourceUrl}`);
  return structuredClone(record);
};

const stripMeta = (record) => {
  const { sourceFile, sourceUrl, geography, period, accessedAt, ...blocks } = record;
  return blocks;
};

const replaceStats = (target, record) => Object.assign(target, stripMeta(record));

const updateSourceMeta = (node) => {
  if (!node || typeof node !== 'object') return;
  for (const [key, value] of Object.entries(node)) {
    if (typeof value === 'string') {
      node[key] = value
        .replace(/T2 2026/g, 'T3 2026')
        .replace(/2e trimestre 2026/g, '3e trimestre 2026')
        .replace(/2e trimestre/g, '3e trimestre')
        .replace(/2026-08-(?:11|12|13)/g, '2026-12-11')
        .replace(/-t2-2026/g, '-t3-2026');
    } else if (value && typeof value === 'object') updateSourceMeta(value);
  }
};

const load = (name) => JSON.parse(fs.readFileSync(path.join(root, 'data', name), 'utf8'));
const save = (name, json) => fs.writeFileSync(path.join(root, 'data', name), `${JSON.stringify(json, null, 2)}\n`);

const updateSimple = (name, sourceUrl) => {
  const json = load(name);
  const record = stats(sourceUrl);
  replaceStats(json, record);
  updateSourceMeta(json);
  if (json.snapshot) {
    json.snapshot.period = 'T3 2026';
    json.snapshot.accessedAt = '2026-12-11';
  }
  if ('verifiedAt' in json) json.verifiedAt = '2026-12-11';
  if ('period' in json) json.period = 'T3 2026';
  save(name, json);
};

updateSimple('ahuntsic-cartierville-market-data.json', url.ahuntsic);
updateSimple('laval-market-data.json', url.laval);
updateSimple('le-plateau-mont-royal-market-data.json', url.plateau);
updateSimple('le-sud-ouest-market-data.json', url.sudOuest);
updateSimple('longueuil-market-data.json', url.longueuil);
updateSimple('mercier-hochelaga-maisonneuve-market-data.json', url.mercier);
updateSimple('repentigny-market-data.json', url.repentigny);
updateSimple('saint-laurent-market-data.json', url.saintLaurent);
updateSimple('vaudreuil-soulanges-market.json', url.vaudreuil);
updateSimple('verdun-ile-des-soeurs-market-data.json', url.verdun);
updateSimple('verdun-market-data.json', url.verdun);
updateSimple('ile-des-soeurs-market-data.json', url.verdun);
updateSimple('ville-marie-market-data.json', url.villeMarie);
updateSimple('villeray-saint-michel-parc-extension-market-data.json', url.vsp);

{
  const json = load('anjou-saint-leonard-market-data.json');
  replaceStats(json.anjou, stats(url.anjou));
  replaceStats(json.saintLeonard, stats(url.saintLeonard));
  delete json.internalSimpleTotals;
  updateSourceMeta(json);
  json.verifiedAt = '2026-12-11';
  json.period = '3e trimestre 2026';
  save('anjou-saint-leonard-market-data.json', json);
}

{
  const json = load('cdn-cote-saint-luc-market-data.json');
  replaceStats(json.cdnNdgContext, stats(url.cdnNdg));
  replaceStats(json.coteSaintLuc, stats(url.coteSaintLuc));
  updateSourceMeta(json);
  json.verifiedAt = '2026-12-11';
  json.period = '3e trimestre 2026';
  save('cdn-cote-saint-luc-market-data.json', json);
}

{
  const json = load('lachine-lasalle-market-data.json');
  replaceStats(json.lachine, stats(url.lachine));
  replaceStats(json.lasalle, stats(url.lasalle));
  delete json.internalSimpleTotals;
  updateSourceMeta(json);
  json.verifiedAt = '2026-12-11';
  json.period = '3e trimestre 2026';
  save('lachine-lasalle-market-data.json', json);
}

{
  const json = load('ouest-de-lile-market-data.json');
  replaceStats(json.references.north, stats(url.pierrefonds));
  replaceStats(json.references.south, stats(url.pointeClaire));
  updateSourceMeta(json);
  json.snapshot.period = 'T3 2026';
  json.snapshot.accessedAt = '2026-12-11';
  save('ouest-de-lile-market-data.json', json);
}

updateSimple('ouest-de-lile-nord-market-data.json', url.pierrefonds);
updateSimple('ouest-de-lile-sud-market-data.json', url.pointeClaire);

{
  const json = load('ndg-montreal-ouest-market-data.json');
  replaceStats(json, stats(url.cdnNdg));
  json.montrealWest = stripMeta(stats(url.montrealWest));
  updateSourceMeta(json);
  json.snapshot.period = 'T3 2026';
  json.snapshot.accessedAt = '2026-12-11';
  json.snapshot.granularityNote = "Les statistiques principales couvrent Côte-des-Neiges/Notre-Dame-de-Grâce. Montréal-Ouest est présenté séparément dans ce fichier; aucune moyenne ni médiane combinée n'est calculée.";
  json.sources.unshift({
    id: 'centris-montreal-ouest-t3-2026', publisher: 'Centris',
    title: 'Montréal-Ouest — statistiques immobilières', url: url.montrealWest,
    period: 'T3 2026 et cumul des 4 derniers trimestres', accessedAt: '2026-12-11',
    supports: ['montrealWest', 'scopeDisclosure'],
  });
  save('ndg-montreal-ouest-market-data.json', json);
}

{
  const json = load('outremont-westmount-vmr-market-data.json');
  replaceStats(json, stats(url.outremont));
  json.references = {
    outremont: stripMeta(stats(url.outremont)),
    westmount: stripMeta(stats(url.westmount)),
    montRoyal: stripMeta(stats(url.montRoyal)),
  };
  updateSourceMeta(json);
  json.snapshot.period = 'T3 2026';
  json.snapshot.accessedAt = '2026-12-11';
  save('outremont-westmount-vmr-market-data.json', json);
}

console.log('Applied T3 2026 statistics to 22 market JSON files.');
