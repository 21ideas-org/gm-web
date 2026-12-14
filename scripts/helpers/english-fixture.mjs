// Small synthetic editions only. Build in an isolated temporary site; never mutate source content.
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { audioGuid, expectedAudioUrl, AUDIO_MEDIA_ORIGIN } from '../../src/lib/audio.mjs';

export const repository = fileURLToPath(new URL('../../', import.meta.url));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
export function editionMarkdown(id, locale, { draft = false, pubDate = id } = {}) {
  const title = locale === 'en' ? `GM, bitcoiner — ${id}` : `Доброе утро, биткоинер — ${id}`;
  const enStats = id === '2026-10-04'
    ? 'As of 2026-10-04 09:55 UTC\nMarket   $82,000 · +2.00% over 24h\nNetwork  Block #970,000 · 1,040 EH/s\nMempool  Next block ≈ 2 sat/vB'
    : 'MARKET\n  Price  $82,000\nNETWORK\n  Block  #970,000\n  Hashrate  1,040 EH/s\nMEMPOOL\n  Fee  1 sat/vB';
  const ruStats = id === '2026-10-04'
    ? 'Замер: 2026-10-04 00:55 UTC\nРынок    $82 000 · +2,00% за 24 ч\nСеть     Блок #970 000'
    : 'fixture stats';
  const body = locale === 'en'
    ? `Intro with [original source](https://example.org/story).\n\n## Network Stats\n\n\`\`\`text\n${enStats}\n\`\`\`\n\n## Technology & Development\n\n#### Synthetic protocol news\n\nA fixture story with a [source](https://example.org/source).\n\n## Price & Market\n\n#### Synthetic market news\n\nAnother fixture story.\n\n## Bitcoin Rap Sheet\n\n#### Synthetic investigation\n\nA final fixture story.\n\n\`\`\`text\nfixture code\n\`\`\`\n`
    : `Синтетическое введение.\n\n## Статистика сети\n\n\`\`\`text\n${ruStats}\n\`\`\`\n\n## Технологии и разработка\n\n#### Синтетическая новость\n\n[Источник](https://example.org/source).\n`;
  return `---\ntitle: ${JSON.stringify(title)}\ndescription: ${JSON.stringify(locale === 'en' ? `Synthetic English headlines ${id}` : `Синтетический выпуск ${id}`)}\npubDate: ${JSON.stringify(pubDate)}\ndraft: ${draft}\ntags: [tech${locale === 'en' ? ', market, scandals, unknown-future-topic' : ''}]\n---\n\n${body}`;
}
export async function historyFixture() {
  let requests = 0;
  const server = createServer((request, response) => {
    requests++;
    const english = new URL(request.url, 'http://localhost').searchParams.get('lang') === 'en';
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ schema: 'bitcoin-calendar.public-events.v2', database: { rows: 3 }, events: [
      { id: 1, date: '2009-10-04', title: english ? 'Synthetic history' : 'Синтетическая история', description: english ? 'A historical fixture event.\n\nSecond paragraph.' : 'Тестовое историческое событие.', url_path: '/2009-10-04/fixture/', media: ['https://example.org/outside.png', 'https://haven.bitcoin-calendar.org/fixture.png', 'https://21ideas.org/later.jpg'] },
      { id: 2, date: '2010-10-04', title: english ? 'Image only' : 'С иллюстрацией', description: english ? 'An event without a permalink.' : 'Событие без ссылки.', media: ['https://media.21ideas.org/no-permalink.jpg'] },
      { id: 3, date: '2011-10-04', title: english ? 'Text only' : 'Только текст', description: english ? 'An event without a supported image.' : 'Событие без подходящей иллюстрации.', media: ['https://media.21ideas.org/excluded.gif'] },
    ] }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${server.address().port}/events`, requests: () => requests,
    close: () => new Promise(resolve => server.close(resolve)) };
}
export function fixtureSite() {
  const root = mkdtempSync(join(tmpdir(), 'gm-english-'));
  for (const name of ['src', 'public', 'ops-reports', 'astro.config.mjs', 'tsconfig.json', 'package.json']) {
    cpSync(resolve(repository, name), join(root, name), { recursive: true, filter: source =>
      !/\/src\/content\/(?:digests|digests-en)(?:\/|$)/.test(source) && !/\/src\/data\/audio(?:\/|$)/.test(source) });
  }
  symlinkSync(resolve(repository, 'node_modules'), join(root, 'node_modules'), 'dir');
  for (const name of ['digests', 'digests-en']) mkdirSync(join(root, 'src/content', name), { recursive: true });
  mkdirSync(join(root, 'src/data/audio'), { recursive: true });
  for (const id of ['2026-10-04', '2026-10-03', '2026-10-02', '2026-09-30']) {
    const note = id === '2026-10-04' ? '\nНа 21ideas [объясняем](https://21ideas.org/passphrase/ "Материал 21ideas по теме"), зачем нужна парольная фраза.\n' : '';
    writeFileSync(join(root, 'src/content/digests', `${id}.md`), editionMarkdown(id, 'ru') + note);
  }
  writeFileSync(join(root, 'src/content/digests/2026-10-05.md'), editionMarkdown('2026-10-05', 'ru', { draft: true }));
  writeFileSync(join(root, 'src/content/digests/unknown.md'), editionMarkdown('unknown', 'ru', { pubDate: '2026-10-06' }));
  const id = '2026-10-04';
  writeFileSync(join(root, `src/data/audio/${id}.json`), JSON.stringify({
    version: 1, episodeId: id, guid: audioGuid(id), publishedAt: `${id}T05:00:00Z`, coveredDate: '2026-10-03',
    digestSha256: sha(readFileSync(join(root, `src/content/digests/${id}.md`))), mediaVersion: 1,
    url: expectedAudioUrl(AUDIO_MEDIA_ORIGIN, id, 1), mimeType: 'audio/mpeg', byteLength: 1234,
    durationSeconds: 60, sha256: sha('synthetic audio metadata; no MP3 exists or is fetched'),
  }));
  return root;
}
export function populateEnglish(root) {
  const dir = join(root, 'src/content/digests-en');
  for (const id of ['2026-10-04', '2026-10-01']) {
    const extra = id === '2026-10-04' ? '\n\n#### Synthetic protocol second\n\nSecond story.\n\n#### Synthetic protocol third\n\nThird story.\n\n#### Synthetic protocol fourth\n\nFourth story.' : '';
    writeFileSync(join(dir, `${id}.md`), editionMarkdown(id, 'en').replace('## Price & Market', `${extra}\n\n## Price & Market`) + '\n## Unknown English heading\n\n#### Unmapped story\n\nKeep this out of hubs.\n');
  }
  writeFileSync(join(dir, '2099-01-01.md'), editionMarkdown('2099-01-01', 'en'));
  writeFileSync(join(dir, '2099-01-02.md'), editionMarkdown('2099-01-02', 'en', { draft: true }));
  writeFileSync(join(dir, '2026-10-03.md'), editionMarkdown('2026-10-03', 'en', { draft: true }));
  for (const id of ['unknown', '2026-02-30', '2026-10-04-en', '2026-10-06']) {
    writeFileSync(join(dir, `${id}.md`), editionMarkdown(id, 'en', { pubDate: '2026-10-05' }));
  }
  mkdirSync(join(dir, 'nested'));
  writeFileSync(join(dir, 'nested/2026-10-02.md'), editionMarkdown('2026-10-02', 'en'));
}
export async function buildFixture(root, historyUrl, flag, timezone = 'America/Los_Angeles') {
  writeFileSync(join(root, '.fixture-clock.mjs'), "Date.now = () => Date.parse('2026-10-04T12:00:00Z');\n");
  const env = { ...process.env, HISTORY_API_URL: historyUrl, TZ: timezone };
  delete env.EN_EDITION_PUBLIC;
  if (flag !== undefined) env.EN_EDITION_PUBLIC = flag;
  // Clear the content cache: each scenario must actually load its own input collection.
  rmSync(join(root, '.astro'), { recursive: true, force: true });
  rmSync(join(root, 'dist'), { recursive: true, force: true });
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--import', join(root, '.fixture-clock.mjs'), join(repository, 'node_modules/astro/bin/astro.mjs'), 'build'], { cwd: root, env });
    let output = '';
    child.stdout.on('data', data => output += data);
    child.stderr.on('data', data => output += data);
    child.on('error', reject);
    child.on('close', code => code === 0 ? resolve(output) : reject(new Error(`Fixture build failed (${code}):\n${output}`)));
  });
}

export function qualifyRussianHub(root) {
  const file = join(root, 'src/content/digests/2026-10-02.md');
  writeFileSync(file, readFileSync(file, 'utf8') + '\n#### Дополнительная новость\n\nСинтетический текст.\n\n#### Ещё одна новость\n\nСинтетический текст.\n');
}
