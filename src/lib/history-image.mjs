const IMAGE_HOSTS = new Set(['21ideas.org', 'media.21ideas.org', 'haven.bitcoin-calendar.org']);
const IMAGE_TYPES = new Map([
  ['png', 'image/png'],
  ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'],
  ['webp', 'image/webp'],
]);

/** @param {unknown} value */
function historyImage(value) {
  if (typeof value !== 'string') return null;
  const address = value.trim();
  // Require an absolute HTTPS address with no userinfo or browser-normalized delimiters.
  if (!/^https:\/\/[^/?#@]+(?:[/?#]|$)/i.test(address) || /[\\\u0000-\u0020\u007f]/u.test(address)) return null;
  let url;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  if (url.port || !IMAGE_HOSTS.has(url.hostname)) return null;
  const extension = /\.([a-z]+)$/i.exec(url.pathname)?.[1].toLowerCase();
  const mime = extension && IMAGE_TYPES.get(extension);
  return mime ? { url: url.href, mime } : null;
}

/** @param {unknown} media */
export function firstHistoryImageUrl(media) {
  if (!Array.isArray(media)) return null;
  for (const entry of media) {
    const image = historyImage(entry);
    if (image) return image.url;
  }
  return null;
}

// Browsers can sniff image formats even when the server sends a different Content-Type.
/** @param {ArrayBuffer} body @param {string} mime */
function matchesImageSignature(body, mime) {
  const header = new Uint8Array(body, 0, Math.min(body.byteLength, 12));
  if (mime === 'image/jpeg') return header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  if (mime === 'image/png') return [137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => header[i] === byte);
  return String.fromCharCode(...header.subarray(0, 4)) === 'RIFF' &&
    String.fromCharCode(...header.subarray(8, 12)) === 'WEBP';
}

/** @param {HTMLImageElement} image */
export function initializeHistoryImage(image) {
  const source = historyImage(image.dataset.historyImage);
  const details = image.closest('details');
  if (!source || !details) return;

  // PNG and WebP can contain animation. The CSS also handles changes after loading.
  const mayAnimate = source.mime !== 'image/jpeg';
  const motion = image.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)');
  image.toggleAttribute('data-motion', mayAnimate);

  async function load() {
    if (!details?.open || !image.isConnected || (mayAnimate && motion?.matches)) return;
    details.removeEventListener('toggle', load);

    let objectUrl;
    try {
      const response = await fetch(source.url, {
        mode: 'cors',
        redirect: 'error',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      const mime = response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
      if (!response.ok || mime !== source.mime) {
        await response.body?.cancel();
        return;
      }

      const body = await response.arrayBuffer();
      if (!image.isConnected || !matchesImageSignature(body, mime)) return;

      objectUrl = URL.createObjectURL(new Blob([body], { type: mime }));
      image.src = objectUrl;
      await image.decode();
      if (image.isConnected) image.hidden = false;
      else image.removeAttribute('src');
    } catch {
      image.removeAttribute('src');
    } finally {
      // The decoded image owns its current resource. Revoke on both success and error.
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }
  }

  details.addEventListener('toggle', load);
  if (details.open) void load(); // The reader may have opened it before this module ran.
}
