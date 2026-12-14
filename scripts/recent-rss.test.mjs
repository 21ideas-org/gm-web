import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { XMLParser } from 'fast-xml-parser';
import { recentDigestRss, renderFeedContent } from '../src/lib/feed.mjs';

const parser = new XMLParser({ ignoreAttributes: false, isArray: (_name, path) => path === 'rss.channel.item' });
const site = new URL('https://gm.21ideas.org');
const enBudget = 943_718;
const ruBudget = 3_774_873;

function fixturePosts(count) {
  return Array.from({ length: count }, (_, index) => {
    // A day with no edition between each pair makes the history floor depend on issues, not calendar days.
    const pubDate = new Date(Date.UTC(2026, 9, 4 - 2 * index));
    const id = pubDate.toISOString().slice(0, 10);
    return {
      id,
      data: { title: `Digest ${id}`, description: 'Fixture & source', pubDate, tags: ['tech'] },
      body: `## Fixture & headlines\n\n[Source](https://example.org/source)\n\nComplete edition ${id}.`,
    };
  });
}

function recentRss(locale, posts) {
  return recentDigestRss({ site, title: 'Fixture digest', description: 'Fixture feed' }, posts, locale);
}

async function readRss(locale, posts) {
  const response = await recentRss(locale, posts);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'application/xml');
  const bytes = Buffer.from(await response.arrayBuffer());
  return { bytes: bytes.length, xml: bytes.toString('utf8') };
}

function checkItems(xml, locale, posts) {
  execFileSync('python3', ['-c', 'import sys, xml.etree.ElementTree as ET; ET.parse(sys.stdin.buffer)'], { input: xml });
  const items = parser.parse(xml).rss.channel.item;
  assert.equal(items.length, posts.length);
  for (const [index, post] of posts.entries()) {
    const item = items[index];
    const link = `${site.origin}${locale === 'en' ? '/en' : ''}/digests/${post.id}/`;
    assert.equal(item.link, link);
    assert.deepEqual(item.guid, { '#text': link, '@_isPermaLink': 'true' });
    assert.equal(item.title, post.data.title);
    assert.equal(item.description, post.data.description);
    assert.equal(item.pubDate, post.data.pubDate.toUTCString());
    assert.equal(item.category, 'tech');
    assert.equal(item['content:encoded'].trim(), renderFeedContent(post.body).trim());
  }
}

test('English RSS measures escaped UTF-8 XML and drops whole items from the oldest end', async () => {
  const posts = fixturePosts(7);
  posts[2].body += `\n\n${'é&'.repeat(75_000)}`;
  const prefix = posts.slice(0, 3);
  const initial = await readRss('en', prefix);
  assert.match(initial.xml, /é&amp;amp;/);
  assert.ok(initial.bytes > initial.xml.length);
  posts[2].body += 'x'.repeat(enBudget - initial.bytes);

  const exact = await readRss('en', posts);
  assert.equal(exact.bytes, enBudget);
  checkItems(exact.xml, 'en', prefix);

  posts[2].body += 'x';
  const trimmed = await readRss('en', posts);
  assert.ok(trimmed.bytes < enBudget);
  checkItems(trimmed.xml, 'en', posts.slice(0, 2));
});

test('English RSS fails clearly when the latest issue alone is one byte over budget', async () => {
  const posts = fixturePosts(2);
  const latest = posts.slice(0, 1);
  const initial = await readRss('en', latest);
  posts[0].body += 'x'.repeat(enBudget - initial.bytes);

  const exact = await readRss('en', posts);
  assert.equal(exact.bytes, enBudget);
  checkItems(exact.xml, 'en', latest);

  posts[0].body += 'x';
  await assert.rejects(recentRss('en', posts), /English RSS.*943718.*2026-10-04/);
});

test('Russian RSS preserves the latest issue and 14 strictly earlier issues at the byte limit', async () => {
  const posts = fixturePosts(18);
  posts[14].body += `\n\n${'я&'.repeat(120_000)}`;
  const required = posts.slice(0, 15);
  const initial = await readRss('ru', required);
  posts[14].body += 'x'.repeat(ruBudget - initial.bytes);

  const exact = await readRss('ru', posts);
  assert.equal(exact.bytes, ruBudget);
  checkItems(exact.xml, 'ru', required);

  posts[14].body += 'x';
  await assert.rejects(recentRss('ru', posts), /Russian RSS.*3774873.*15 required editions/);
});

test('Russian RSS requires the entire eligible history when fewer than 15 issues exist', async () => {
  const posts = fixturePosts(3);
  const initial = await readRss('ru', posts);
  checkItems(initial.xml, 'ru', posts);
  posts[2].body += 'x'.repeat(ruBudget - initial.bytes + 1);
  await assert.rejects(recentRss('ru', posts), /Russian RSS.*3774873.*3 required editions/);
});
