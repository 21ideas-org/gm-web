import { eligibleEnglishEdition } from '../../lib/editions.mjs';
import { getCollection } from 'astro:content';
import { englishRss } from '../../lib/english-rss.js';
import { EN_EDITION_PUBLIC } from '../../lib/locale';

export async function GET(context) {
	const posts = EN_EDITION_PUBLIC ? (await getCollection('digests-en', post => eligibleEnglishEdition(post)))
		.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf()) : [];
	return englishRss(context.site, posts);
}
