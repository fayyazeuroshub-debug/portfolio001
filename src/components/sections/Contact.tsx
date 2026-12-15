import { profile } from '@/data/profile';
import { ContactForm } from '../ContactForm';
import { NAV } from '@/data/nav';
import { SectionHead } from '../ui/Reveal';

export function Contact() {
  return (
    <section id="contact" data-tone="dark" className="dark-surface relative bg-[#101113] py-28 text-[#efe9dd] md:py-36">
      <div className="mx-auto max-w-site px-5 md:px-8">
        <SectionHead
          index="06"
          eyebrow="Contact"
          dark
          title={
            <>
              Let’s build your <span className="italic text-gold-light">pipeline.</span>
            </>
          }
          intro={profile.availability + '. Based in Rawalpindi, working with clients across time zones.'}
        />
        <div className="grid gap-10 md:grid-cols-12">
          <div className="glass p-6 md:col-span-7 md:p-8">
            <ContactForm dark />
          </div>
          <div className="space-y-3 md:col-span-5">
            {[
              ['Email', profile.email, `mailto:${profile.email}`],
              ['Phone / WhatsApp', profile.phone, `tel:${profile.phone.replace(/\s/g, '')}`],
              ['LinkedIn', 'linkedin.com/in/muhammad-ffayyaz', profile.linkedin],
            ].map(([k, v, href]) => (
              <a key={k} href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="glass group flex items-center justify-between p-5 transition hover:border-gold/40">
                <span>
                  <span className="eyebrow block text-[#a49c8e]">{k}</span>
                  <span className="mt-1 block font-display text-xl">{v}</span>
                </span>
                <span aria-hidden className="text-gold transition group-hover:translate-x-1">→</span>
              </a>
            ))}
          </div>
        </div>

        <footer className="mt-24 grid gap-8 border-t border-white/10 pt-10 text-sm text-[#a49c8e] md:grid-cols-3">
          <div>
            <p className="font-name text-2xl font-extrabold tracking-[-0.03em] text-[#efe9dd]">M. Fayyaz</p>
            <p className="mt-2 text-xs">AI Researcher · Business Development Executive</p>
          </div>
          <nav aria-label="Footer index">
            <p className="eyebrow mb-3 text-gold/70">Index</p>
            <ul className="grid grid-cols-2 gap-1.5">
              {NAV.map((n) => (
                <li key={n.id}>
                  <a href={`#${n.id}`} className="hover:text-[#efe9dd]">
                    <span className="font-mono text-[10px] text-gold/70">{n.n}</span> {n.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="text-xs leading-relaxed">
            <p>Verified figures: Performance Summary Report, 15–27 Aug 2026 (period results, not lifetime totals). Career dates: CV.</p>
            <p className="mt-2">Simulated modules are demonstrations and do not connect to Upwork or any client system.</p>
            <a href="#workspace" className="mt-4 inline-block text-gold-light hover:underline">
              Back to top ↑
            </a>
          </div>
        </footer>
      </div>
    </section>
  );
}
