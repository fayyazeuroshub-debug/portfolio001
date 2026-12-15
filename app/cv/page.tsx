import type { Metadata } from 'next';
import Image from 'next/image';
import { careerLabel, education, languages, profile, roles, skillGroups } from '@/data/profile';
import { REPORT_PERIOD, reportKpis } from '@/data/report';
import { site, siteUrl } from '@/data/site';

const publicUrl = siteUrl.includes('localhost') ? null : siteUrl.replace(/^https?:\/\//, '');

/**
 * PUBLIC CV — the printable source of /Muhammad-Fayyaz-CV.pdf.
 * Built only from verified data already on the site. Deliberately left out: home area, referee details,
 * client names, the invites count, and any figure not in the CV or the verified report.
 * Regenerate the PDF after editing (see CLAUDE_RESUME.md).
 */
export const metadata: Metadata = {
  title: `CV — ${profile.name}`,
  description: `Curriculum vitae of ${profile.name}, ${site.role}.`,
  robots: { index: false }, // the PDF is the shareable copy; keep search results on the home page
};

// The invites count must never appear: only these report figures are shown.
const KPI_KEYS = ['bids', 'rate', 'followups', 'leads', 'profiles', 'eod'] as const;
const kpis = KPI_KEYS.map((k) => reportKpis.find((x) => x.key === k)!);

const levels = (l: (typeof languages)[number]) =>
  [l.read && 'read', l.write && 'write', l.speak && 'speak'].filter(Boolean).join(' · ');

function Heading({ children }: { children: React.ReactNode }) {
  return <h2 className="border-b border-[#16181b] pb-1.5 font-mono text-[10.5px] uppercase tracking-[0.18em] text-[#16181b]">{children}</h2>;
}

export default function CvPage() {
  return (
    <div className="cv-root min-h-screen bg-[#e9e5de] py-10 print:bg-white print:py-0">
      <style>{`
        @page { size: A4; margin: 14mm 16mm; }
        @media print {
          html, body { background: #fff !important; }
          .cv-sheet { box-shadow: none !important; width: auto !important; padding: 0 !important; }
          .cv-noprint { display: none !important; }
        }
      `}</style>

      <p className="cv-noprint mx-auto mb-4 flex max-w-[210mm] items-center justify-between px-2 text-xs text-[#5c5852]">
        <a href="/" className="underline underline-offset-4">← Back to the portfolio</a>
        <a href="/Muhammad-Fayyaz-CV.pdf" download className="border-b border-[#16181b] pb-0.5 text-[#16181b]">Download PDF</a>
      </p>

      <main id="main" className="cv-sheet mx-auto w-[210mm] max-w-full bg-white px-[16mm] py-[14mm] text-[#16181b] shadow-[0_1px_30px_rgba(0,0,0,0.08)]">
        {/* Header */}
        <header className="flex items-start justify-between gap-6 border-b-2 border-[#16181b] pb-5">
          <div>
            <h1 className="font-name text-[30px] font-extrabold leading-none tracking-[-0.02em]">{profile.name}</h1>
            <p className="mt-2 font-display text-[17px] font-light">{site.role} · AI Researcher</p>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-[#3d3a35]">
              <li>Pakistan · PKT (UTC+5)</li>
              <li><a href={`mailto:${profile.email}`}>{profile.email}</a></li>
              <li><a href={`tel:${profile.phone.replace(/\s/g, '')}`}>{profile.phone}</a></li>
              <li><a href={profile.linkedin}>{profile.linkedin.replace(/^https:\/\/www\./, '').replace(/\/$/, '')}</a></li>
            </ul>
          </div>
          <div className="relative h-[34mm] w-[28mm] shrink-0 overflow-hidden bg-[#ddd7cc]">
            <Image src={profile.photo} alt={`Portrait of ${profile.name}`} fill sizes="120px" className="object-cover" priority />
          </div>
        </header>

        {/* Summary */}
        <section className="mt-5">
          <Heading>Profile</Heading>
          <p className="mt-2.5 text-[12px] leading-[1.6]">
            Business Development Executive with {careerLabel.replace('yrs', 'years').replace('mos', 'months')} in business development
            and client-facing roles. I run Upwork business development end to end: lead research, prospect qualification, tailored
            proposals, consistent follow-up and daily pipeline reporting. I combine AI tools and graphic design with business development
            to build engaging content, practical solutions and long-term client relationships.
          </p>
        </section>

        {/* Verified results */}
        <section className="mt-5">
          <Heading>Verified results · Performance report, {REPORT_PERIOD}</Heading>
          <dl className="mt-3 grid grid-cols-3 gap-x-6 gap-y-3">
            {kpis.map((k) => (
              <div key={k.key} className="border-l-2 border-[#9a3a20] pl-2.5">
                <dt className="text-[10px] uppercase tracking-wider text-[#5c5852]">{k.label}</dt>
                <dd className="font-display text-[19px] font-light leading-tight">{k.value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2.5 text-[10px] text-[#5c5852]">Results for this two-week period only, compiled from daily end-of-day reports. Not lifetime totals.</p>
        </section>

        {/* Experience */}
        <section className="mt-5">
          <Heading>Experience</Heading>
          {roles.map((r) => (
            <article key={r.id} className="mt-3.5 break-inside-avoid">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="text-[13.5px] font-semibold">
                  {r.role}
                  <span className="font-normal text-[#5c5852]"> · {r.org}{r.place && r.place !== '—' ? `, ${r.place}` : ''}</span>
                </h3>
                <span className="shrink-0 font-mono text-[10.5px] text-[#5c5852]">{r.label}</span>
              </div>
              {r.alt && <p className="text-[11px] italic text-[#5c5852]">Working as {r.alt}</p>}
              <ul className="mt-1.5 grid list-none gap-1 text-[11.5px] leading-[1.5]">
                {r.responsibilities.map((x) => (
                  <li key={x} className="relative pl-3.5 before:absolute before:left-0 before:top-[0.6em] before:h-[4px] before:w-[4px] before:bg-[#9a3a20]">{x}</li>
                ))}
              </ul>
            </article>
          ))}
        </section>

        {/* Skills */}
        <section className="mt-5 break-inside-avoid">
          <Heading>Skills &amp; tools</Heading>
          <dl className="mt-2.5 grid gap-1.5 text-[11.5px] leading-[1.5]">
            {skillGroups.map((g) => (
              <div key={g.title} className="grid grid-cols-[46mm_1fr] gap-3">
                <dt className="font-semibold">{g.title}</dt>
                <dd>{g.items.join(', ')}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Education + languages */}
        <section className="mt-5 grid grid-cols-2 gap-8 break-inside-avoid">
          <div>
            <Heading>Education</Heading>
            <p className="mt-2.5 text-[12px] font-semibold">{education.degree}</p>
            <p className="text-[11.5px]">{education.school}</p>
            <p className="font-mono text-[10.5px] text-[#5c5852]">{education.period}</p>
          </div>
          <div>
            <Heading>Languages</Heading>
            <ul className="mt-2.5 grid gap-1 text-[11.5px]">
              {languages.map((l) => (
                <li key={l.name} className="flex justify-between gap-3">
                  <span className="font-semibold">{l.name}</span>
                  <span className="text-[#5c5852]">{levels(l)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <footer className="mt-6 flex justify-between border-t border-[#cec7bb] pt-2.5 text-[10px] text-[#5c5852]">
          <span>References available on request.</span>
          <span>{publicUrl ? `Portfolio: ${publicUrl}` : 'Portfolio: The Dealflow Studio'}</span>
        </footer>
      </main>
    </div>
  );
}
