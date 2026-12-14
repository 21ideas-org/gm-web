import rss from '@astrojs/rss';
import { renderFeedContent } from './feed.mjs';

export function englishRss(site, posts, path = 'en/rss.xml') {
	return rss({
		title: 'GM, bitcoiner',
		description: 'Daily Bitcoin-only news digest',
		site: new URL('en/', site),
		xmlns: { atom: 'http://www.w3.org/2005/Atom' },
		customData: `<language>en-US</language><atom:link href="${new URL(path, site)}" rel="self" type="application/rss+xml" />`,
		items: posts.map((post) => ({
			title: post.data.title,
			description: post.data.description,
			pubDate: post.data.pubDate,
			link: `/en/digests/${post.id}/`,
			content: renderFeedContent(post.body ?? ''), // → <content:encoded>
			categories: post.data.tags,
		})),
	});
}

export async function datedEnglishRss(site, post) {
	const response = await englishRss(site, [post], `en/rss/${post.id}.xml`);
	// The Nostr consumer limits the full UTF-8 XML response, including escaped content.
	if ((await response.clone().arrayBuffer()).byteLength > 1024 * 1024) {
		throw new Error(`English RSS lookup exceeds 1 MiB for ${post.id}`);
	}
	return response;
}
