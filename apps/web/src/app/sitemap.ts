import type { MetadataRoute } from 'next';
import { COMMUNITY_GUIDES } from '@/lib/guides-data';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://127.0.0.1:3000';
  const staticRoutes = [
    '/home',
    '/official-prices',
    '/official-api',
    '/api-gateways',
    '/api-gateways/inspector',
    '/compare/claude-pro',
    '/compare/codex',
    '/compare/gemini',
    '/channels',
    '/apply',
    '/ip',
    '/guides',
  ];
  const guideRoutes = COMMUNITY_GUIDES.map((g) => `/guides/${g.slug}`);
  return [...staticRoutes, ...guideRoutes].map((route) => ({
    url: `${base}${route}`,
    lastModified: '2026-12-20',
  }));
}
