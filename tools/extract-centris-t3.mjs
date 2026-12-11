import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const sourceDir = path.join(root, 'sources', 'centris-t3-2026');
const manifestFile = path.join(root, 'sources', 'centris-t3-2026-manifest.json');

const decode = (value = '') => value
  .replace(/&#xA0;?|&nbsp;/gi, ' ')
  .replace(/&#xE9;|&eacute;/gi, 'é')
  .replace(/&#xEE;/gi, 'î')
  .replace(/&#x2019;|&rsquo;/gi, '’')
  .replace(/<[^>]+>/g, '')
  .replace(/\s+/g, ' ')
  .trim();

const asValue = (raw) => {
  const text = decode(raw);
  if (!text || text === '**') return null;
  const normalized = text.replace(/\$/g, '').replace(/\s/g, '').replace(',', '.');
  if (!/^-?\d+(?:\.\d+)?$/.test(normalized)) return text;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : text;
};

const stat = (html, id) => {
  const match = html.match(new RegExp(`<td\\s+id=["']stat${id}["'][^>]*>([\\s\\S]*?)<\\/td>`, 'i'));
  return match ? asValue(match[1]) : undefined;
};

const title = (html) => decode(html.match(/<span id=["']titleStats["']>([\s\S]*?)<\/span>/i)?.[1]);

const buildCategory = (html, ids) => ({
  quarter: {
    sales: stat(html, ids.sales),
    salesVariation: stat(html, ids.salesVariation),
    activeListings: stat(html, ids.active),
    activeListingsVariation: stat(html, ids.activeVariation),
    medianPrice: stat(html, ids.price),
    medianPriceVariation: stat(html, ids.priceVariation),
    avgDaysOnMarket: stat(html, ids.days),
    avgDaysOnMarketVariation: stat(html, ids.daysVariation),
  },
  rolling4Q: {
    sales: stat(html, ids.rollingSales),
    salesVariation: stat(html, ids.rollingSalesVariation),
    activeListings: stat(html, ids.rollingActive),
    activeListingsVariation: stat(html, ids.rollingActiveVariation),
    medianPrice: stat(html, ids.rollingPrice),
    medianPriceVariation: stat(html, ids.rollingPriceVariation),
    avgDaysOnMarket: stat(html, ids.rollingDays),
    avgDaysOnMarketVariation: stat(html, ids.rollingDaysVariation),
  },
});

const categoryIds = {
  singleFamily: { sales: 49, salesVariation: 50, rollingSales: 51, rollingSalesVariation: 52, active: 53, activeVariation: 54, rollingActive: 55, rollingActiveVariation: 56, days: 57, daysVariation: 58, rollingDays: 59, rollingDaysVariation: 60, price: 61, priceVariation: 62, rollingPrice: 63, rollingPriceVariation: 64 },
  condo: { sales: 17, salesVariation: 18, rollingSales: 19, rollingSalesVariation: 20, active: 21, activeVariation: 22, rollingActive: 23, rollingActiveVariation: 24, days: 25, daysVariation: 26, rollingDays: 27, rollingDaysVariation: 28, price: 29, priceVariation: 30, rollingPrice: 31, rollingPriceVariation: 32 },
  plex2to5: { sales: 33, salesVariation: 34, rollingSales: 35, rollingSalesVariation: 36, active: 37, activeVariation: 38, rollingActive: 39, rollingActiveVariation: 40, days: 41, daysVariation: 42, rollingDays: 43, rollingDaysVariation: 44, price: 45, priceVariation: 46, rollingPrice: 47, rollingPriceVariation: 48 },
};

const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
const records = manifest.sources.map(({ file, url }) => {
  const html = fs.readFileSync(path.join(sourceDir, file), 'utf8');
  const period = /3<sup>e<\/sup>&nbsp;trimestre&nbsp;2026/i.test(html) ? 'T3 2026' : null;
  return {
    sourceFile: file,
    sourceUrl: url,
    geography: title(html),
    period,
    accessedAt: '2026-12-11',
    residential: {
      quarter: {
        sales: stat(html, 1), salesVariation: stat(html, 2),
        newListings: stat(html, 5), newListingsVariation: stat(html, 6),
        activeListings: stat(html, 9), activeListingsVariation: stat(html, 10),
        volumeThousands: stat(html, 13), volumeVariation: stat(html, 14),
      },
      rolling4Q: {
        sales: stat(html, 3), salesVariation: stat(html, 4),
        newListings: stat(html, 7), newListingsVariation: stat(html, 8),
        activeListings: stat(html, 11), activeListingsVariation: stat(html, 12),
        volumeThousands: stat(html, 15), volumeVariation: stat(html, 16),
      },
    },
    singleFamily: buildCategory(html, categoryIds.singleFamily),
    condo: buildCategory(html, categoryIds.condo),
    plex2to5: buildCategory(html, categoryIds.plex2to5),
  };
});

const output = path.join(root, 'sources', 'centris-t3-2026.json');
fs.writeFileSync(output, `${JSON.stringify({ generatedAt: new Date().toISOString(), records }, null, 2)}\n`);
console.log(`Wrote ${records.length} records to ${output}`);
