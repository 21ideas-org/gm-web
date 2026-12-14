import rss from '@astrojs/rss';
import { digestFeedItem, recentDigestRss } from './feed.mjs';

function englishRssOptions(site, path = 'en/rss.xml') {
	return {
		title: 'GM, bitcoiner',
		description: 'Daily Bitcoin-only news digest',
		site: new URL('en/', site),
		xmlns: { atom: 'http://www.w3.org/2005/Atom' },
		customData: `<language>en-US</language><atom:link href="${new URL(path, site)}" rel="self" type="application/rss+xml" />`,
	};
}

export function englishRss(site, posts) {
	return recentDigestRss(englishRssOptions(site), posts, 'en');
}

export async function datedEnglishRss(site, post) {
	const response = await rss({
		...englishRssOptions(site, `en/rss/${post.id}.xml`),
		items: [digestFeedItem(post, 'en')],
	});
	// The Nostr consumer limits the full UTF-8 XML response, including escaped content.
	if ((await response.clone().arrayBuffer()).byteLength > 1024 * 1024) {
		throw new Error(`English RSS lookup exceeds 1 MiB for ${post.id}`);
	}
	return response;
}
