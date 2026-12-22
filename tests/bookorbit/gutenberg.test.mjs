import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('BookOrbit Gutenberg indexer', async t => {
  const root = await mkdtemp(join(tmpdir(), 'bookorbit-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  process.env.APP_DATA_PATH = root;
  await mkdir(join(root, 'gutenberg'));
  const book = { id: '11', title: "Alice's Adventures in Wonderland", author: 'Lewis Carroll', language: 'en' };
  const rows = [
    { ...book, id: '2', author: 'Another author' },
    { ...book, id: '3', language: 'fr' },
    book,
    ...['4', '5', '6'].map(id => ({ ...book, id, title: `${book.title} (illustrated)` })),
  ];
  await writeFile(join(root, 'gutenberg/books.json'), JSON.stringify(rows));
  const { default: plugin } = await import('../../charts/bookorbit/files/gutenberg.mjs');
  const query = { title: 'Alice’s Adventures in Wonderland', author: 'Lewis Carroll', mediaKind: 'ebook', limit: 20 };

  await t.test('ranks the author and language, checks at most four EPUBs and skips missing files', async () => {
    const calls = [];
    const host = {
      async fetch(url, { method }) {
        calls.push([method, url]);
        if (url.endsWith('pg2.epub')) return new Response(null, { status: 404 });
        if (url.endsWith('pg3.epub')) throw new Error('timeout');
        return new Response(null, { headers: { 'content-length': '345678' } });
      },
    };
    const results = await plugin.search(query, {}, host);
    assert.equal(calls.length, 4);
    assert.ok(calls.every(([method]) => method === 'HEAD'));
    assert.equal(results[0].guid, '11');
    assert.equal(results[0].sizeBytes, 345678);
    assert.equal(results[0].seeders, null);
    assert.equal(results.length, 2);
    assert.equal((await plugin.search({ ...query, limit: 1 }, {}, host)).length, 1);
  });

  await t.test('distinguishes no matches from a mirror outage', async () => {
    assert.deepEqual(await plugin.search({ ...query, title: ' ' }), []);
    assert.deepEqual(await plugin.search({ ...query, mediaKind: 'audiobook' }), []);
    assert.deepEqual(await plugin.search({ ...query, title: 'Wonder' }), []);
    const host = { fetch: async () => new Response(null, { status: 503 }) };
    await assert.rejects(plugin.search(query, {}, host), /503/);
  });

  await t.test('reconstructs the URL from a numeric ID and never trusts a release URL', async () => {
    const file = await plugin.resolveFile({ guid: '11', downloadUrl: 'https://example.invalid/' });
    assert.equal(file.url, 'https://gutenberg.pglaf.org/cache/epub/11/pg11.epub');
    assert.equal(file.fileName, 'pg11.epub');
    await assert.rejects(plugin.resolveFile({ guid: '../11' }), /Invalid/);
  });
});
