'use client';

import { AIResearch } from './AIResearch';
import { Analytics } from './Analytics';
import { Bidding } from './Bidding';
import { CareerModule, ContactModule } from './CareerContact';
import { Cases } from './Cases';
import { CRM } from './CRM';
import { FollowUps } from './FollowUps';
import { Invites } from './Invites';
import { Overview } from './Overview';
import { ProfilesOps } from './ProfilesOps';
import { Projects } from './Projects';

export const MODULES = [
  { id: 'overview', n: '01', label: 'Overview', glyph: '◎' },
  { id: 'bidding', n: '02', label: 'Bidding & Proposals', glyph: '✎' },
  { id: 'invites', n: '03', label: 'Invitations', glyph: '✉' },
  { id: 'crm', n: '04', label: 'Clients & CRM', glyph: '◇' },
  { id: 'profiles', n: '05', label: 'Profile Ops', glyph: '◐' },
  { id: 'projects', n: '06', label: 'Projects & Tasks', glyph: '▦' },
  { id: 'followups', n: '07', label: 'Follow-ups', glyph: '↻' },
  { id: 'ai', n: '08', label: 'AI Research', glyph: '✦' },
  { id: 'analytics', n: '09', label: 'Analytics', glyph: '▥' },
  { id: 'career', n: '10', label: 'Career', glyph: '⌇' },
  { id: 'cases', n: '11', label: 'Case Studies', glyph: '❏' },
  { id: 'contact', n: '12', label: 'Contact', glyph: '☏' },
] as const;

export type ModuleId = (typeof MODULES)[number]['id'];

export const isModuleId = (v: string | undefined): v is ModuleId => !!v && MODULES.some((m) => m.id === v);

/** Renders one command-center module. Shared by the Command Center and the desk computer. */
export function ModuleView({ mod, focus, go }: { mod: ModuleId; focus?: string; go: (m: string, id?: string) => void }) {
  switch (mod) {
    case 'overview':
      return <Overview go={go} />;
    case 'bidding':
      return <Bidding focus={focus} />;
    case 'invites':
      return <Invites focus={focus} />;
    case 'crm':
      return <CRM focus={focus} />;
    case 'profiles':
      return <ProfilesOps focus={focus} />;
    case 'projects':
      return <Projects focus={focus} />;
    case 'followups':
      return <FollowUps focus={focus} />;
    case 'ai':
      return <AIResearch />;
    case 'analytics':
      return <Analytics />;
    case 'career':
      return <CareerModule />;
    case 'cases':
      return <Cases focus={focus} />;
    case 'contact':
      return <ContactModule />;
  }
}
