import type { Viewport } from 'next';
import { StudioHeader } from '@/components/studio/StudioHeader';
import { StudioHero } from '@/components/studio/StudioHero';
import { Loader } from '@/components/studio/Loader';
import { SmoothScroll } from '@/components/studio/SmoothScroll';
import { SiteCursor } from '@/components/studio/SiteCursor';
import { About } from '@/components/studio/sections/About';
import { Cases } from '@/components/studio/sections/Cases';
import { Contact, Footer } from '@/components/studio/sections/Contact';
import { Experience } from '@/components/studio/sections/Experience';
import { Overview } from '@/components/studio/sections/Overview';
import { Process, ProcessDetail } from '@/components/studio/sections/Process';
import { ServiceDetail, Services, Statement } from '@/components/studio/sections/Services';
import { Tools } from '@/components/studio/sections/Tools';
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

const INTRO = `(function(){var l=document.querySelector('.mf-loader'),s;if(!l)return;try{s=sessionStorage.getItem('mf:intro')==='1'}catch(e){}if(s||location.hash||matchMedia('(prefers-reduced-motion: reduce)').matches){l.style.display='none';return}l.classList.add('is-run');setTimeout(function(){if(!l.classList.contains('is-js')){l.classList.remove('is-run');l.style.display='none'}},5000)})()`;

/** Rebuild daily so experience durations stay current. */
export const revalidate = 86400;

export const viewport: Viewport = { themeColor: '#f2efe8' };

export default function Home() {
  return (
    <div className="bg-st-bg text-st-ink">
      {/* Night colours, if chosen before, ahead of the first paint. */}
      <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem('mf:night')==='1')document.documentElement.dataset.night=''}catch(e){}` }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personLd).replace(/</g, '\\u003c') }} />
      <StudioHeader />
      <main id="main">
        <StudioHero />
        <About />
        <Services />
        <ServiceDetail />
        <Statement />
        <Process />
        <ProcessDetail />
        <Overview />
        <Tools />
        <Experience />
        <Cases />
        <Contact />
      </main>
      <Footer />
      <SiteCursor />
      <SmoothScroll />
      <Loader />
      {/* Before the first paint: no opening screen on later visits, #section links or reduced motion. It also
          clears the screen if the page's scripts never start. */}
      <script dangerouslySetInnerHTML={{ __html: INTRO }} />
    </div>
  );
}
