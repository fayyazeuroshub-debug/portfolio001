import Image from 'next/image';
import { education, profile } from '@/data/profile';
import { Reveal, SectionHead } from '../ui/Reveal';

const facts = [
  ['Focus', 'Upwork operations, bidding & client acquisition'],
  ['Strength', 'Tailored proposals and clear client communication'],
  ['Toolkit', 'HubSpot, Zoho CRM, Notion, Asana, Jira, Google Workspace'],
  ['Based in', `${profile.location} · GMT+5`],
  ['Education', `${education.degree.replace('Bachelor of Science (BS)', 'BS')}, FURC`],
];

export function Profile() {
  return (
    <section id="profile" data-tone="light" className="relative bg-ivory py-28 md:py-36">
      <div className="mx-auto max-w-site px-5 md:px-8">
        <SectionHead
          index="02"
          eyebrow="Profile"
          title={
            <>
              Creativity and technology, <span className="italic text-olive">applied to growth.</span>
            </>
          }
          intro={profile.summary}
        />
        <div className="grid gap-10 md:grid-cols-12">
          <Reveal className="md:col-span-5">
            <figure>
              <div className="relative aspect-[4/5] overflow-hidden rounded-[28px] bg-beige">
                <Image src={profile.photo} alt="Portrait of Muhammad Fayyaz" fill sizes="(max-width: 768px) 100vw, 40vw" className="object-cover" priority={false} />
                <div className="absolute inset-0 bg-gradient-to-t from-walnut/30 to-transparent mix-blend-multiply" />
              </div>
              <figcaption className="eyebrow mt-3 flex justify-between text-muted">
                <span>Fig. 02 — Muhammad Fayyaz</span>
                <span>Rawalpindi</span>
              </figcaption>
            </figure>
          </Reveal>
          <div className="md:col-span-7">
            <Reveal>
              <ol className="divide-y divide-black/10 border-y border-black/10">
                {facts.map(([k, v], i) => (
                  <li key={k} className="grid grid-cols-12 gap-4 py-5">
                    <span className="col-span-2 font-mono text-xs text-gold-deep">0{i + 1}</span>
                    <span className="eyebrow col-span-3 pt-0.5 text-muted">{k}</span>
                    <span className="col-span-7 font-display text-lg leading-snug text-ink md:text-xl">{v}</span>
                  </li>
                ))}
              </ol>
            </Reveal>
            <Reveal delay={120} className="mt-10 rounded-3xl bg-walnut p-8 text-ivory">
              <p className="eyebrow text-gold-light">How I work</p>
              <p className="mt-4 font-display text-2xl leading-snug md:text-3xl">
                Analyse the requirement, match the right profile, write a proposal around the client’s problem, then follow up until the conversation moves.
              </p>
              <p className="mt-4 text-sm text-ivory/70">Drawn from the responsibilities on my CV and the process recorded in my August 2026 performance report.</p>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
