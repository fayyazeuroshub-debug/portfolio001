import type { MetadataRoute } from 'next';
import { siteUrl } from '@/data/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/ops', '/cv'] },
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
