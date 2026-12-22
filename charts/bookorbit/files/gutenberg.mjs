// BookOrbit indexer API v1. All searches are local; only a chosen EPUB hits the mirror.
import { readFile, stat } from 'node:fs/promises';

const catalogPath = `${process.env.APP_DATA_PATH || '/data'}/gutenberg/books.json`;
const mirror = 'https://gutenberg.pglaf.org';
let catalog;

function normalize(text) {
  return text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

async function books() {
  const { mtimeMs } = await stat(catalogPath);
  if (catalog?.mtimeMs !== mtimeMs) {
    const rows = JSON.parse(await readFile(catalogPath, 'utf8'));
    for (const row of rows) row.key = normalize(row.title);
    catalog = { mtimeMs, rows };
  }
  return catalog.rows;
}

function epubUrl(id) {
  // A release supplied by the UI must never be able to choose a download host or path.
  if (!/^[1-9]\d{0,7}$/.test(id)) throw new Error('Invalid Gutenberg identifier');
  return `${mirror}/cache/epub/${id}/pg${id}.epub`;
}

export default {
  apiVersion: 1,
  version: '1.0.0',
  type: 'gutenberg',
  label: 'Project Gutenberg',
  defaultBaseUrl: mirror,
  requiresCredential: false,
  credentialKind: null,
  mediaKinds: ['ebook'],
  usesCategories: false,
  seedsBack: false,

  async test() {
    const rows = await books();
    return { success: rows.length > 0, indexerName: `Project Gutenberg (${rows.length} titles)` };
  },

  async search(query) {
    const title = normalize(query.title);
    if (!title || query.mediaKind !== 'ebook') return [];
    const authors = normalize(query.author || '').split(' ').filter(Boolean);
    const matches = [];
    for (const row of await books()) {
      if (!row.key.includes(title)) continue;
      const author = normalize(row.author);
      // Keep other editions visible. BookOrbit applies its own language and quality filters.
      const score = (row.key === title ? 4 : 0)
        + (authors.length && authors.every(word => author.includes(word)) ? 2 : 0)
        + (row.language === (query.language || 'en') ? 1 : 0);
      matches.push({ row, score });
    }
    return matches.sort((a, b) => b.score - a.score).slice(0, Math.min(30, query.limit))
      .map(({ row }) => ({
        guid: row.id,
        title: row.title,
        bookTitle: row.title,
        author: row.author,
        language: row.language,
        format: 'epub',
        downloadUrl: epubUrl(row.id),
        infoUrl: `https://www.gutenberg.org/ebooks/${row.id}`,
        sizeBytes: null,
        seeders: null,
        leechers: null,
        primaryFileCount: 1,
        freeleech: true,
      }));
  },

  async resolveFile({ guid }) {
    return { url: epubUrl(guid), fileName: `pg${guid}.epub`, format: 'epub', sizeBytes: null };
  },
};
