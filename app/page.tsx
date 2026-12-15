import type { Viewport } from 'next';
import { StudioHeader } from '@/components/studio/StudioHeader';
import { StudioHero } from '@/components/studio/StudioHero';
import { About, CaseStudies, Contact, Overview, Process, Services } from '@/components/studio/StudioSections';
import { profile } from '@/data/profile';
import { site, siteUrl } from '@/data/site';

/** Structured data for search engines. Only facts already shown on the page; no city or private details. */
const personLd = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: profile.name,
  jobTitle: site.role,
  url: siteUrl,
  sameAs: [profile.linkedin],
  worksFor: { '@type': 'Organization', name: 'EurosHub' },
  address: { '@type': 'PostalAddress', addressCountry: 'PK' },
  knowsAbout: ['Upwork business development', 'Lead generation', 'Prospect research', 'Proposal writing', 'Pipeline management'],
};

/** Rebuild daily so experience durations stay current. */
export const revalidate = 86400;

export const viewport: Viewport = { themeColor: '#ece8e1' };

export default function Home() {
  return (
    <div className="bg-st-bg text-st-ink">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personLd).replace(/</g, '\\u003c') }} />
      <StudioHeader />
      <main id="main">
        <StudioHero />
        <Overview />
        <Services />
        <CaseStudies />
        <Process />
        <About />
        <Contact />
      </main>
    </div>
  );
}
