import { isSystemDesignLabEnabled } from '../lib/system-design/featureFlag.js';

const BASE_URL = 'https://www.algomania.in';

export function buildSitemapEntries() {
  const staticEntries = [
    { path: '/', changefreq: 'daily', priority: '1.0' },
    { path: '/algorithms', changefreq: 'weekly', priority: '0.9' },
    { path: '/sorting', changefreq: 'weekly', priority: '0.9' },
    { path: '/graphs', changefreq: 'weekly', priority: '0.9' },
    { path: '/trees', changefreq: 'weekly', priority: '0.9' },
    { path: '/data-structures', changefreq: 'weekly', priority: '0.9' },
    { path: '/dynamic-programming', changefreq: 'weekly', priority: '0.8' },
    { path: '/backtracking', changefreq: 'weekly', priority: '0.8' },
    { path: '/strings', changefreq: 'weekly', priority: '0.8' },
    { path: '/labs/kafka', changefreq: 'weekly', priority: '0.9' },
    { path: '/labs/message-broker', changefreq: 'weekly', priority: '0.9' },
    { path: '/system-design-notes', changefreq: 'weekly', priority: '0.8' },
  ];

  if (isSystemDesignLabEnabled()) {
    staticEntries.push({
      path: '/labs/system-design',
      changefreq: 'weekly',
      priority: '0.9',
    });
  }

  return staticEntries;
}

export function generateSitemapXml() {
  const lastmod = '2026-12-16';
  const urls = buildSitemapEntries()
    .map(
      (entry) => `  <url>
    <loc>${BASE_URL}${entry.path}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>\n`;
}

export async function getServerSideProps({ res }) {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.write(generateSitemapXml());
  res.end();

  return { props: {} };
}

export default function SitemapXml() {
  return null;
}
