import type { Metadata } from 'next';
import { achievements, cvSkills, cvTools, education, profile, roles } from '@/data/profile';
import { site, siteUrl } from '@/data/site';

const publicUrl = siteUrl.includes('localhost') ? 'fayyaz1307.vercel.app' : siteUrl.replace(/^https?:\/\//, '');

/**
 * PUBLIC CV — the printable source of /Muhammad-Fayyaz-CV.pdf.
 * Built only from verified data already on the site. Deliberately left out: the city, home area, referee details
 * and client names. Text follows the CV of December 2026; EurosHub is the current job, so it ends in "Present".
 * Regenerate the PDF after editing (see CLAUDE_RESUME.md).
 */
export const metadata: Metadata = {
  title: `CV — ${profile.name}`,
  description: `Curriculum vitae of ${profile.name}, ${site.role}.`,
  robots: { index: false }, // the PDF is the shareable copy; keep search results on the home page
};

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
            <p className="mt-2 font-display text-[17px] font-light">{site.role}</p>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-[#3d3a35]">
              <li>Pakistan · PKT (UTC+5)</li>
              <li><a href={`mailto:${profile.email}`}>{profile.email}</a></li>
              <li><a href={`tel:${profile.phone.replace(/\s/g, '')}`}>{profile.phone}</a></li>
              <li><a href={profile.linkedin}>{profile.linkedin.replace(/^https:\/\/www\./, '').replace(/\/$/, '')}</a></li>
            </ul>
          </div>
        </header>

        {/* Summary */}
        <section className="mt-5">
          <Heading>Profile</Heading>
          <p className="mt-2.5 text-[12px] leading-[1.6]">
            {profile.summary}
          </p>
        </section>

        {/* Selected achievements */}
        <section className="mt-5">
          <Heading>Selected achievements</Heading>
          <ul className="mt-2.5 grid gap-1.5 text-[11.5px] leading-[1.5]">
            {achievements.map((a) => (
              <li key={a.title}>
                <strong className="font-semibold">{a.title}.</strong> {a.text}
              </li>
            ))}
          </ul>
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
              <ul className="mt-1.5 grid list-none gap-1 text-[11.5px] leading-[1.5]">
                {r.responsibilities.map((x) => (
                  <li key={x} className="relative pl-3.5 before:absolute before:left-0 before:top-[0.6em] before:h-[4px] before:w-[4px] before:bg-[#1f5a43]">{x}</li>
                ))}
              </ul>
            </article>
          ))}
        </section>

        {/* Skills and tools */}
        {([['Business development skills', cvSkills], ['Tools', cvTools]] as const).map(([title, groups]) => (
          <section key={title} className="mt-5 break-inside-avoid">
            <Heading>{title}</Heading>
            <dl className="mt-2.5 grid gap-1.5 text-[11.5px] leading-[1.5]">
              {groups.map((g) => (
                <div key={g.title} className="grid grid-cols-[65mm_1fr] gap-3">
                  <dt className="font-semibold">{g.title}</dt>
                  <dd>{g.items.map((x, i) => (i && groups === cvSkills ? x.toLowerCase() : x)).join(', ')}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}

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
            <p className="mt-2.5 text-[11.5px]">English, Urdu and Punjabi (spoken and written)</p>
            <p className="text-[11.5px]">Arabic (reading and writing)</p>
          </div>
        </section>

        <footer className="mt-6 flex justify-between border-t border-[#cec7bb] pt-2.5 text-[10px] text-[#5c5852]">
          <span>References available on request.</span>
          <span>Portfolio: {publicUrl}</span>
        </footer>
      </main>
    </div>
  );
}
