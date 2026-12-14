// The combined feed has separate source catalogs. See docs/podcast/21ideas-migration.md.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { XMLParser } from 'fast-xml-parser';
import sanitizeHtml from 'sanitize-html';
import { parse } from 'yaml';
import { loadAudioEpisodes } from '../src/lib/audio.mjs';
import { eligibleEdition } from '../src/lib/editions.mjs';
import { listeningEpisodes } from '../src/lib/listen.mjs';
import { PODCAST_SHOW } from '../src/lib/podcast-config.mjs';
import { renderPodcastFeed } from '../src/lib/podcast.mjs';
import { SITE_NAME } from '../src/site-identity.mjs';

const sourceDirs = ['src/data/podcast', 'src/data/audio', 'src/content/digests'];
const [podcastPath, audioPath, digestPath] = sourceDirs;
const git = (...args) => execFileSync('git', args, { maxBuffer: 64 * 1024 * 1024 });
const base = process.env.PODCAST_BASE || 'HEAD';
const checkBuiltSite = process.env.CHECK_BUILT_SITE === '1';
const feedPath = 'dist/podcast.xml';
// PR builds supply the same clock to Astro and this test. For a regular local
// build, the feed's write time approximates the route's render time.
const asOf = process.env.PODCAST_AS_OF !== undefined
  ? Number(process.env.PODCAST_AS_OF)
  : checkBuiltSite ? statSync(feedPath).mtimeMs : Number(git('show', '-s', '--format=%ct', 'HEAD')) * 1000;
assert.ok(Number.isFinite(asOf) && asOf > 0, 'invalid podcast publication cutoff');

const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
const writeJson = (path, value) => writeFileSync(path, JSON.stringify(value));
const sha256 = data => createHash('sha256').update(data).digest('hex');

function readCatalog(root, show = PODCAST_SHOW, dailyName = SITE_NAME) {
  const readPodcast = file => readJson(join(root, podcastPath, file + '.json'));
  const audioDir = join(root, audioPath);
  const digestsDir = join(root, digestPath);
  const digests = new Map();
  for (const file of readdirSync(digestsDir).filter(file => file.endsWith('.md'))) {
    const frontmatter = readFileSync(join(digestsDir, file), 'utf8').split(/^---[ \t]*\r?$/m)[1];
    const fields = parse(frontmatter);
    digests.set(file.slice(0, -3), { ...fields, pubDate: new Date(fields.pubDate), draft: fields.draft ?? false });
  }
  const sidecars = new Map(readdirSync(audioDir).filter(file => file.endsWith('.json'))
    .map(file => [file.slice(0, -5), readJson(join(audioDir, file))]));
  return {
    show, dailyName, asOf, audioDir, digestsDir, digests, sidecars,
    archive: readPodcast('21ideas-archive'),
    archiveMedia: readPodcast('21ideas-media'),
    books: readPodcast('books'),
    releases: readPodcast('releases'),
  };
}

function publishedDailySidecars({ digests, sidecars }) {
  return [...sidecars].filter(([id]) => {
    const digest = digests.get(id);
    return digest?.draft === false && /^\d{4}-\d{2}-\d{2}$/.test(id)
      && Number.isFinite(digest.pubDate.valueOf()) && digest.pubDate.toISOString().slice(0, 10) === id;
  }).map(([, sidecar]) => sidecar);
}

function valueBlock(value) {
  if (!value) return undefined;
  const { recipients, ...attributes } = value;
  return {
    ...attributes,
    'podcast:valueRecipient': recipients.map(recipient =>
      Object.fromEntries(Object.entries(recipient).map(([key, value]) => [key, String(value)]))),
  };
}

function lightningAddressBlock(recipients) {
  return valueBlock({
    type: 'lightning',
    method: 'lnaddress',
    recipients: recipients.map(recipient => ({ ...recipient, type: 'lnaddress' })),
  });
}

// The expected entries come from the raw catalogs, independently of the audio
// loader, edition filter, and feed renderer used to produce the observed XML.
function expectedEntries(catalog) {
  const rows = new Map();
  const add = (guid, date, media, { payment, permalink = 'false' } = {}) => {
    assert.ok(!rows.has(guid), 'duplicate catalog GUID ' + guid);
    rows.set(guid, {
      xml: {
        date: new Date(date).toUTCString(),
        enclosure: { url: media.url, length: String(media.byteLength ?? media.length), type: media.mimeType ?? media.type },
        permalink,
        payment,
      },
      source: { publishedAt: Date.parse(date), sha256: media.sha256, mediaVersion: media.mediaVersion },
    });
  };

  const archiveMedia = new Map(catalog.archiveMedia.episodes.map(media => [media.guid, media]));
  for (const entry of catalog.archive.episodes) {
    const media = archiveMedia.get(entry.guid);
    assert.ok(media, 'missing archive media mapping for ' + entry.guid);
    add(entry.guid, entry.pubDate, media, {
      permalink: entry.guidIsPermaLink,
      payment: valueBlock(catalog.show.archiveValueOverrides?.[entry.guid]),
    });
  }
  for (const entry of catalog.releases.episodes) {
    if (Date.parse(entry.pubDate) <= catalog.asOf) {
      add(entry.guid, entry.pubDate, entry.enclosure, { permalink: entry.guidIsPermaLink });
    }
  }
  for (const book of catalog.books.series) {
    for (const chapter of book.chapters) {
      if (chapter.published === true && Date.parse(chapter.publishedAt) <= catalog.asOf) {
        add(chapter.guid, chapter.publishedAt, chapter, { payment: lightningAddressBlock(book.recipients) });
      }
    }
  }
  const dailyPayment = lightningAddressBlock([
    { name: catalog.dailyName, address: catalog.show.dailyLightningAddress, split: 100 },
  ]);
  for (const sidecar of publishedDailySidecars(catalog)) {
    add(sidecar.guid, sidecar.publishedAt, sidecar, { payment: dailyPayment });
  }
  return rows;
}

function renderCatalog(catalog) {
  const audio = loadAudioEpisodes({ audioDir: catalog.audioDir, digestsDir: catalog.digestsDir, log: () => {} }).episodes;
  const digests = [...catalog.digests].map(([id, data]) => ({
    id, data, title: data.title, description: data.description, dateLabel: id, draft: data.draft,
  })).filter(eligibleEdition);
  return { xml: renderPodcastFeed({ ...catalog, audio, digests }), audio, digests };
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  parseTagValue: false,
  isArray: key => ['item', 'podcast:valueRecipient'].includes(key),
});

function showIdentity(show) {
  return {
    guid: show.guid,
    title: show.title,
    feed: show.siteOrigin + '/podcast.xml',
    funding: show.siteOrigin + '/support/',
    payment: valueBlock(show.archiveValue),
  };
}

function verifyFeed(xml, show, expected, previous) {
  const channel = parser.parse(xml).rss.channel;
  assert.deepEqual({
    guid: channel['podcast:guid'],
    title: channel.title,
    feed: channel['atom:link'].href,
    funding: channel['podcast:funding'].url,
    payment: channel['podcast:value'],
  }, showIdentity(show), 'show identity or payment information changed');

  const rows = new Map();
  for (const item of channel.item ?? []) {
    const id = item.guid?.['#text'];
    assert.ok(id, 'missing XML GUID');
    assert.ok(!rows.has(id), 'duplicate XML GUID ' + id);
    rows.set(id, {
      date: new Date(item.pubDate).toUTCString(),
      enclosure: item.enclosure,
      permalink: item.guid.isPermaLink,
      payment: item['podcast:value'],
    });
  }
  for (const [id, row] of expected) {
    assert.deepEqual(rows.get(id), row.xml, 'missing or changed XML episode ' + id);
  }
  for (const id of rows.keys()) assert.ok(expected.has(id), 'unexpected XML episode ' + id);
  for (const [id, row] of previous) {
    assert.deepEqual(expected.get(id), row, 'lost or changed published episode ' + id);
  }
}

function verifyListenPage(html, dailyUrls) {
  const sources = [];
  const parents = [];
  sanitizeHtml(html, {
    allowedTags: [],
    allowedAttributes: {},
    onOpenTag(tag, { src }) {
      if (src !== undefined && (tag === 'audio' || (tag === 'source' && parents.at(-1) === 'audio'))) {
        sources.push(src);
      }
      parents.push(tag);
    },
    onCloseTag() {
      parents.pop();
    },
  });
  assert.deepEqual(sources.sort(), [...dailyUrls].sort(), '/listen/ audio sources');
}

test('the built listener check rejects non-daily audio even with the daily source present', () => {
  const daily = '<source src="daily.mp3">';
  const stream = 'stream.mp3';
  const verify = html => verifyListenPage(html, ['daily.mp3']);
  assert.throws(() => verify(`<audio>${daily}</audio><audio src="${stream}"></audio>`), /\/listen\/ audio sources/);
  assert.throws(() => verify(`<audio src="${stream}">${daily}</audio>`), /\/listen\/ audio sources/);
  assert.throws(() => verify(`<audio>${daily}<source src="${stream}"></audio>`), /\/listen\/ audio sources/);

  verify(`<picture><source src="cover.jpg"></picture><audio>${daily}</audio>`);
  verify('<audio src="daily.mp3"></audio>');
});

function fixture(t, copySources = false) {
  const root = mkdtempSync(join(tmpdir(), 'gm-podcast-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  if (copySources) for (const dir of sourceDirs) cpSync(dir, join(root, dir), { recursive: true });
  return root;
}

test('combined feed and daily listener preserve the published podcast', async t => {
  const root = fixture(t);
  const configPath = 'src/lib/podcast-config.mjs';
  const identityPath = 'src/site-identity.mjs';
  execFileSync('tar', ['-xf', '-', '-C', root], {
    input: git('archive', base, configPath, identityPath, ...sourceDirs),
    env: { ...process.env, LC_ALL: 'C' },
  });
  const { PODCAST_SHOW: oldShow } = await import(pathToFileURL(join(root, configPath)));
  const { SITE_NAME: oldName } = await import(pathToFileURL(join(root, identityPath)));
  const previous = expectedEntries(readCatalog(root, oldShow, oldName));
  const current = readCatalog('.');
  const expected = expectedEntries(current);
  const { xml, audio, digests } = renderCatalog(current);

  assert.deepEqual(showIdentity(current.show), showIdentity(oldShow), 'published show identity changed');
  verifyFeed(xml, current.show, expected, previous);
  const daily = publishedDailySidecars(current);
  assert.deepEqual(listeningEpisodes(digests, audio).map(entry => entry.audio.guid).sort(),
    daily.map(sidecar => sidecar.guid).sort());

  if (checkBuiltSite) {
    verifyFeed(readFileSync(feedPath, 'utf8'), current.show, expected, previous);
    verifyListenPage(readFileSync('dist/listen/index.html', 'utf8'), daily.map(sidecar => sidecar.url));
  }

  await t.test('rejects incorrect enclosures and duplicate GUIDs', () => {
    const verify = candidate => verifyFeed(candidate, current.show, expected, previous);
    assert.throws(() => verify(xml.replace(/length="\d+"/, 'length="0"')), /missing or changed XML episode/);
    assert.throws(() => verify(xml.replace(/<enclosure url="[^"]+"/, '<enclosure url="wrong"')), /missing or changed XML episode/);
    const item = xml.match(/<item>[\s\S]*?<\/item>/)[0];
    assert.throws(() => verify(xml.replace('</channel>', item + '</channel>')), /duplicate XML GUID/);
  });

  await t.test('excludes a draft and a future chapter', () => {
    const books = structuredClone(current.books);
    const [draft, future] = books.series.flatMap(book => book.chapters).filter(chapter => expected.has(chapter.guid));
    draft.published = false;
    future.publishedAt = new Date(asOf + 86_400_000).toISOString();
    const pending = { ...current, books };
    const eligible = expectedEntries(pending);
    assert.equal(eligible.size, expected.size - 2);
    verifyFeed(renderCatalog(pending).xml, current.show, eligible, new Map());
  });

  await t.test('detects a deletion from both the source file and the feed', t => {
    const copy = fixture(t, true);
    const path = join(copy, podcastPath, 'books.json');
    const books = readJson(path);
    const book = books.series.find(series => series.chapters.some(chapter => expected.has(chapter.guid)));
    const index = book.chapters.findIndex(chapter => expected.has(chapter.guid));
    const [removed] = book.chapters.splice(index, 1);
    writeJson(path, books);

    const changed = readCatalog(copy);
    const rows = expectedEntries(changed);
    const { xml: reducedFeed } = renderCatalog(changed);
    assert.ok(!rows.has(removed.guid));
    verifyFeed(reducedFeed, changed.show, rows, new Map());
    assert.throws(() => verifyFeed(reducedFeed, changed.show, rows, expected), {
      message: new RegExp('^lost or changed published episode ' + removed.guid),
    });
  });

  await t.test('a normal new digest and audio sidecar preserve earlier episodes', t => {
    const copy = fixture(t, true);
    const coveredDate = [...current.digests.keys(), ...current.sidecars.keys()]
      .filter(id => /^\d{4}-\d{2}-\d{2}$/.test(id)).sort().at(-1);
    const id = new Date(Date.parse(coveredDate) + 86_400_000).toISOString().slice(0, 10);
    const markdown = `---\ntitle: New digest\ndescription: Today's news\npubDate: ${id}\ndraft: false\n---\n\nNew digest.\n`;
    writeFileSync(join(copy, digestPath, id + '.md'), markdown);
    const sidecar = {
      ...daily[0],
      episodeId: id,
      guid: 'gm-audio:' + id,
      publishedAt: id + 'T06:00:00Z',
      coveredDate,
      digestSha256: sha256(markdown),
      mediaVersion: 1,
      url: `https://audio.21ideas.org/podcasts/${id}.mp3`,
      sha256: sha256('test audio for ' + id),
    };
    writeJson(join(copy, audioPath, id + '.json'), sidecar);

    const added = readCatalog(copy);
    const rows = expectedEntries(added);
    assert.equal(rows.size, expected.size + 1);
    const rendered = renderCatalog(added);
    verifyFeed(rendered.xml, added.show, rows, expected);
    assert.deepEqual(listeningEpisodes(rendered.digests, rendered.audio).map(entry => entry.audio.guid).sort(),
      [...daily.map(entry => entry.guid), sidecar.guid].sort());
  });
});
