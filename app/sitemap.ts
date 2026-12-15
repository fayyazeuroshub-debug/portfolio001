import type { MetadataRoute } from 'next';
import { siteUrl } from '@/data/site';

/** Only the public home page; /ops is noindex and kept out on purpose. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: siteUrl, lastModified: new Date(), changeFrequency: 'monthly', priority: 1 }];
}
