import { getRssString } from '@astrojs/rss';
import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';
const markdown = new MarkdownIt();
export const sanitizeFeedHtml = html => sanitizeHtml(html, {
  allowedTags: sanitizeHtml.defaults.allowedTags.concat(['h1', 'h2', 'img']),
  allowedAttributes: { ...sanitizeHtml.defaults.allowedAttributes, img: ['src', 'alt', 'title'] },
});
export const renderFeedContent = body => sanitizeFeedHtml(markdown.render(body));

/** @typedef {{ id: string, body?: string, data: { title: string, description: string, pubDate: Date, tags: string[] } }} DigestPost */

/** @param {DigestPost} post @param {'ru' | 'en'} locale */
export function digestFeedItem(post, locale) {
  return {
    title: post.data.title,
    description: post.data.description,
    pubDate: post.data.pubDate,
    link: `${locale === 'en' ? '/en' : ''}/digests/${post.id}/`,
    content: renderFeedContent(post.body ?? ''),
    categories: post.data.tags,
  };
}

/**
 * @param {Omit<import('@astrojs/rss').RSSOptions, 'items'>} options
 * @param {DigestPost[]} posts Eligible editions, newest first.
 * @param {'ru' | 'en'} locale
 */
export async function recentDigestRss(options, posts, locale) {
  const isRussian = locale === 'ru';
  const maxBytes = Math.floor((isRussian ? 4 : 1) * 1024 * 1024 * 0.9);
  const items = posts.slice(0, 60).map(post => digestFeedItem(post, locale));
  const serialize = count => getRssString({ ...options, items: items.slice(0, count) });

  let upper = items.length;
  let xml = await serialize(upper);
  if (Buffer.byteLength(xml) > maxBytes) {
    let lower = Math.min(isRussian ? 15 : 1, upper);
    if (lower < upper) xml = await serialize(lower);
    if (Buffer.byteLength(xml) > maxBytes) {
      const latest = posts[0] ? ` (latest ${posts[0].id})` : '';
      const label = lower === 1 ? 'edition' : 'editions';
      throw new Error(`${isRussian ? 'Russian' : 'English'} RSS exceeds its ${maxBytes}-byte budget with ${lower} required ${label}${latest}`);
    }

    // Find the longest prefix that fits. Astro serializes each trial using the already-rendered HTML.
    while (upper - lower > 1) {
      const middle = Math.floor((lower + upper) / 2);
      const candidate = await serialize(middle);
      if (Buffer.byteLength(candidate) <= maxBytes) {
        lower = middle;
        xml = candidate;
      } else {
        upper = middle;
      }
    }
  }

  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
}
