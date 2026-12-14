import { getCollection } from 'astro:content';
import { eligibleEnglishEdition } from '../../../lib/editions.mjs';
import { EN_EDITION_PUBLIC } from '../../../lib/locale';
import { datedEnglishRss } from '../../../lib/english-rss.js';

export async function getStaticPaths() {
	if (!EN_EDITION_PUBLIC) return [];
	const posts = await getCollection('digests-en', post => eligibleEnglishEdition(post));
	return posts.map(post => ({ params: { date: post.id }, props: { post } }));
}

export function GET({ site, props: { post } }) {
	return datedEnglishRss(site, post);
}
