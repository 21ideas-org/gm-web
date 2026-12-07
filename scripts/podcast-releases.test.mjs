import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { escapeXml, renderPodcastFeed } from '../src/lib/podcast.mjs';
import { PODCAST_SHOW } from '../src/lib/podcast-config.mjs';

const releases = JSON.parse(readFileSync(new URL('../src/data/podcast/releases.json', import.meta.url), 'utf8'));
const [stream] = releases.episodes;
const asOf = Date.parse(stream.pubDate);
const opts = { show: PODCAST_SHOW, digests: [], audio: new Map(), releases, asOf };

test('a standalone release publishes the complete transcript and support URLs as plain text', () => {
  const xml = renderPodcastFeed(opts);
  assert.ok(xml.includes(`<guid isPermaLink="false">${stream.guid}</guid>`));
  assert.ok(xml.includes(`<description>${escapeXml(stream.description)}</description>`));
  assert.ok(stream.description.startsWith('Стрим от 6 декабря'));
  assert.ok(stream.description.includes('\nhttps://21ideas.org/posts/ii-i-bezopasnost-bitkoina/\n'));
  assert.ok(stream.description.endsWith('\nhttps://21ideas.org/contribute/'));
  assert.ok(xml.includes(`<link>${stream.link}</link>`));
  assert.ok(xml.includes(`<enclosure url="${stream.enclosure.url}" length="${stream.enclosure.length}" type="audio/mpeg"/>`));
  assert.ok(xml.includes(`<itunes:image href="${stream.itunes.imageUrl}"/>`));
  assert.ok(!renderPodcastFeed({ ...opts, asOf: asOf - 1 }).includes(stream.guid));
});

test('a standalone release is merged in date order and cannot duplicate an existing episode', () => {
  const archived = {
    ...stream,
    guid: 'previous-episode',
    pubDate: new Date(asOf - 1000).toUTCString(),
    enclosure: { ...stream.enclosure, url: 'https://audio.21ideas.org/podcasts/archive/2024-06-08.mp3' },
  };
  const archive = { version: 1, episodes: [archived] };
  const xml = renderPodcastFeed({ ...opts, archive });
  assert.ok(xml.indexOf(stream.guid) < xml.indexOf(archived.guid));
  assert.throws(
    () => renderPodcastFeed({ ...opts, archive: { ...archive, episodes: [{ ...archived, guid: stream.guid }] } }),
    /duplicate identity/,
  );
  assert.throws(
    () => renderPodcastFeed({ ...opts, archive: { ...archive, episodes: [{ ...archived, enclosure: stream.enclosure }] } }),
    /duplicate identity/,
  );
});
