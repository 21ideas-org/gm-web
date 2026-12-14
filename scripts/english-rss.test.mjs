import assert from 'node:assert/strict';
import test from 'node:test';
import { datedEnglishRss } from '../src/lib/english-rss.js';

test('dated RSS accepts exactly 1 MiB of encoded XML and rejects one byte more', async () => {
  const site = new URL('https://gm.21ideas.org');
  const post = {
    id: '2026-10-04',
    data: {
      title: 'GM, bitcoiner',
      description: 'Synthetic Bitcoin headlines.',
      pubDate: new Date('2026-10-04'),
      tags: ['tech'],
    },
    body: `A fixture story. ${'é&'.repeat(75_000)}`,
  };
  const maxBytes = 1_048_576;
  const initial = await datedEnglishRss(site, post);
  const xml = await initial.text();
  assert.ok(xml.includes('é&amp;amp;'));
  post.body += 'x'.repeat(maxBytes - Buffer.byteLength(xml));

  const atLimit = await datedEnglishRss(site, post);
  assert.equal(atLimit.status, 200);
  assert.equal(atLimit.headers.get('content-type'), 'application/xml');
  assert.equal((await atLimit.arrayBuffer()).byteLength, maxBytes);

  post.body += 'x';
  await assert.rejects(datedEnglishRss(site, post), /English RSS lookup exceeds 1 MiB for 2026-10-04/);
});
