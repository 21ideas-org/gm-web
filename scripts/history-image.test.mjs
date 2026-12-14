import assert from 'node:assert/strict';
import { resolveObjectURL } from 'node:buffer';
import { setImmediate } from 'node:timers/promises';
import test from 'node:test';
import { firstHistoryImageUrl, initializeHistoryImage } from '../src/lib/history-image.mjs';

const pngUrl = 'https://haven.bitcoin-calendar.org/event.PNG';
const jpegUrl = 'https://21ideas.org/event.jpeg';
const webpUrl = 'https://media.21ideas.org/event.webp';
const png = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
const jpeg = Uint8Array.of(0xff, 0xd8, 0xff);

test('selects the first allowed HTTPS image in API order', () => {
  const excluded = [
    null, '', ' ', 'nonsense', '/image.png', '//21ideas.org/image.png',
    'https:21ideas.org/image.png', 'https://[21ideas.org/image.png',
    'ftp://21ideas.org/image.png', 'http://21ideas.org/image.png',
    'https://21ideas.org:444/image.png', 'https://user:password@21ideas.org/image.png',
    'https://@21ideas.org/image.png', 'https://21ideas.org@outside.test/image.png',
    'https://outside.test@21ideas.org/image.png', 'https://21ideas.org.outside.test/image.png',
    'https://subdomain.21ideas.org/image.png', 'https://bitcoin-calendar.org/image.png',
    'https://21ideas.org/image.gif', 'https://21ideas.org/image.mp4',
    'https://21ideas.org/image.svg', 'https://21ideas.org/image?name=file.png',
  ];
  for (const entry of excluded) assert.equal(firstHistoryImageUrl([entry]), null, String(entry));
  assert.equal(firstHistoryImageUrl([...excluded, pngUrl, jpegUrl]), pngUrl);
  assert.equal(firstHistoryImageUrl([' https://21ideas.org:443/event.JpG?size=640 ']), 'https://21ideas.org/event.JpG?size=640');
  assert.equal(firstHistoryImageUrl([jpegUrl]), jpegUrl);
  assert.equal(firstHistoryImageUrl([webpUrl]), webpUrl);
  for (const media of [undefined, null, [], jpegUrl]) assert.equal(firstHistoryImageUrl(media), null);
});

function fixture(url = pngUrl, { reduced = false, decode = async () => {} } = {}) {
  const details = Object.assign(new EventTarget(), { open: false });
  const attributes = new Set();
  const image = {
    dataset: { historyImage: url },
    ownerDocument: { defaultView: { matchMedia: () => ({ matches: reduced }) } },
    isConnected: true,
    hidden: true,
    closest: selector => selector === 'details' ? details : null,
    toggleAttribute(name, value) { value ? attributes.add(name) : attributes.delete(name); },
    removeAttribute(name) { delete this[name]; },
    async decode() {
      assert.ok(resolveObjectURL(this.src), 'The decoder receives a live, local object URL');
      await decode();
    },
  };
  const toggle = (open) => {
    details.open = open;
    details.dispatchEvent(new Event('toggle'));
  };
  initializeHistoryImage(image);
  return { attributes, image, toggle };
}

test('fetches once on open, decodes before display and revokes the object URL', async t => {
  let completeFetch;
  let completeDecode;
  const request = t.mock.method(globalThis, 'fetch', () => new Promise(resolve => { completeFetch = resolve; }));
  const { image, toggle } = fixture(pngUrl, { decode: () => new Promise(resolve => { completeDecode = resolve; }) });
  toggle(false);
  assert.equal(request.mock.callCount(), 0);
  assert.equal(image.src, undefined);
  toggle(true);
  toggle(false);
  toggle(true);
  assert.equal(request.mock.callCount(), 1);
  assert.deepEqual(request.mock.calls[0].arguments, [pngUrl, {
    mode: 'cors', redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer',
  }]);

  completeFetch(new Response(png, { headers: { 'content-type': 'Image/PNG; x-test=fixture' } }));
  await setImmediate();
  assert.equal(image.hidden, true);
  assert.equal(resolveObjectURL(image.src).type, 'image/png');
  completeDecode();
  await setImmediate();
  assert.equal(image.hidden, false);
  assert.equal(resolveObjectURL(image.src), undefined);
  toggle(false);
  toggle(true);
  assert.equal(request.mock.callCount(), 1);
  assert.equal(image.hidden, false);
});

test('refuses unsuccessful, mislabelled, rejected and undecodable images without retrying', async t => {
  const cases = [
    ['404', () => new Response(png, { status: 404, headers: { 'content-type': 'image/png' } })],
    ['wrong content type', () => new Response(png, { headers: { 'content-type': 'image/jpeg' } })],
    ['wrong file signature', () => new Response('GIF89a', { headers: { 'content-type': 'image/png' } })],
    ['network or redirect rejection', () => { throw new TypeError('Failed to fetch'); }],
    ['decode rejection', () => new Response(png, { headers: { 'content-type': 'image/png' } }), true],
  ];
  for (const [name, respond, decodeFails] of cases) {
    await t.test(name, async test => {
      const request = test.mock.method(globalThis, 'fetch', async () => respond());
      let objectUrl;
      const { image, toggle } = fixture(pngUrl, { decode: async () => {
        objectUrl = image.src;
        throw new Error('Decode error');
      } });
      toggle(true);
      await setImmediate();
      assert.equal(Boolean(objectUrl), Boolean(decodeFails));
      assert.equal(image.hidden, true);
      assert.equal(image.src, undefined);
      if (objectUrl) assert.equal(resolveObjectURL(objectUrl), undefined);
      toggle(false);
      toggle(true);
      assert.equal(request.mock.callCount(), 1);
    });
  }
});

test('reduced motion skips potentially animated media and still shows JPEG', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(jpeg, { headers: { 'content-type': 'image/jpeg' } }));
  for (const url of [pngUrl, webpUrl]) {
    const { attributes, image, toggle } = fixture(url, { reduced: true });
    toggle(true);
    assert.equal(attributes.has('data-motion'), true);
    assert.equal(image.hidden, true);
    assert.equal(request.mock.callCount(), 0);
  }
  const { attributes, image, toggle } = fixture(jpegUrl, { reduced: true });
  toggle(true);
  await setImmediate();
  assert.equal(request.mock.callCount(), 1);
  assert.equal(attributes.has('data-motion'), false);
  assert.equal(image.hidden, false);
});
