/**
 * ONE source for the site's public address. Metadata, canonical, robots, sitemap and the share image all read it,
 * so a domain change is a one-line edit.
 *
 * Order: an explicit NEXT_PUBLIC_SITE_URL → Vercel's production domain (set automatically on deploy) → localhost.
 */
const fromVercel = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined;

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || fromVercel || 'http://localhost:3000').replace(/\/$/, '');

export const site = {
  name: 'Muhammad Fayyaz',
  title: 'Muhammad Fayyaz — Business Development Executive, Upwork',
  shortTitle: 'Muhammad Fayyaz',
  description:
    'Upwork business development: lead generation, prospect research, tailored proposals, follow-ups, pipeline management and client coordination.',
  role: 'Business Development Executive',
  locale: 'en_US',
};
