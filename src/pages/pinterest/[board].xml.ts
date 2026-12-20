/**
 * Pinterest-feed per bord (RSS 2.0), voor Auto-publish in Pinterest.
 * Pinterest leest de feed en maakt van elk nieuw item binnen 24 uur een pin op het gekoppelde bord.
 * Bron: het Pinterest-veld op artikelen in Sanity (afbeelding, bord, datum). Geen handmatige lijst.
 * Testbuilds (noindex) krijgen geen feeds.
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { getPinterestItems, type PinterestItem } from '@/lib/content';
import { absoluteUrl, siteNoIndex } from '@/lib/seo/meta';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cut = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1).replace(/\s+\S*$/, '')}…`);
/** Pins staan vanaf 08:00 Nederlandse tijd (winter) in de feed. */
const rfc822 = (date: string) => new Date(`${date}T07:00:00Z`).toUTCString();

export const getStaticPaths: GetStaticPaths = async () => {
  if (siteNoIndex) return [];
  const items = await getPinterestItems();
  const boards = [...new Set(items.map((i) => i.board))].filter((b) => /^[a-z0-9-]+$/.test(b));
  return boards.map((board) => ({ params: { board }, props: { items: items.filter((i) => i.board === board) } }));
};

export const GET: APIRoute = ({ params, props, site }) => {
  const items = (props as { items: PinterestItem[] }).items;
  const self = absoluteUrl(`/pinterest/${params.board}.xml`, site);
  const entries = items.map((i) => {
    const link = absoluteUrl(`/${i.pillar}/${i.slug}/`, site);
    const type = i.image.mimeType || 'image/jpeg';
    return [
      '    <item>',
      `      <title>${esc(cut(i.title, 100))}</title>`,
      `      <link>${esc(link)}</link>`,
      `      <guid isPermaLink="false">jgl-pin-${esc(i._id)}</guid>`,
      `      <pubDate>${rfc822(i.publishAt)}</pubDate>`,
      `      <description>${esc(cut(i.description ?? '', 500))}</description>`,
      `      <enclosure url="${esc(i.image.url)}" length="${i.image.size ?? 0}" type="${esc(type)}" />`,
      `      <media:content url="${esc(i.image.url)}" medium="image" type="${esc(type)}"${i.image.width ? ` width="${i.image.width}" height="${i.image.height}"` : ''}>`,
      i.alt ? `        <media:description>${esc(i.alt)}</media:description>` : '',
      '      </media:content>',
      '    </item>',
    ].filter(Boolean).join('\n');
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>JouwGezinsleven – Pinterest – ${esc(String(params.board))}</title>
    <link>${esc(absoluteUrl('/', site))}</link>
    <description>Pins van JouwGezinsleven voor het bord ${esc(String(params.board))}</description>
    <language>nl-NL</language>
    <atom:link href="${esc(self)}" rel="self" type="application/rss+xml" />
${entries.join('\n')}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
