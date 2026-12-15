import type { Metadata } from 'next';
import { Header } from '@/components/Header';
import { CommandCenter } from '@/components/ops/CommandCenter';
import { Career } from '@/components/sections/Career';
import { Contact } from '@/components/sections/Contact';
import { Ecosystem } from '@/components/sections/Ecosystem';
import { Hero } from '@/components/sections/Hero';
import { Profile } from '@/components/sections/Profile';

/** The previous interactive version (12-module command center). Kept for reference, not indexed. */
export const metadata: Metadata = { title: 'Ops workspace — Muhammad Fayyaz', robots: { index: false } };

/** Rebuild daily so "years of experience" stays current. */
export const revalidate = 86400;

export default function OpsPage() {
  return (
    <>
      <Header />
      <main id="main">
        <Hero />
        <Profile />
        <Career />
        <CommandCenter />
        <Ecosystem />
        <Contact />
      </main>
    </>
  );
}
