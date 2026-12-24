/**
 * Content for "The Dealflow Studio". Facts come only from the CV (profile.ts) and the
 * 15–27 Aug 2026 performance report (report.ts). Anything not documented is an
 * explicit placeholder. No clients, metrics or results are invented.
 */

/** Page sections after the desk, in order. The desk hero is [01]; these are numbered from 02. */
export const SECTIONS = [
  { id: 'about', label: 'About', n: '02' },
  { id: 'services', label: 'Services', n: '03' },
  { id: 'process', label: 'Process', n: '04' },
  { id: 'overview', label: 'Overview', n: '05' },
  { id: 'tools', label: 'Tools', n: '06' },
  { id: 'experience', label: 'Experience', n: '07' },
  { id: 'cases', label: 'Case studies', n: '08' },
  { id: 'contact', label: 'Contact', n: '09' },
] as const;
export type SectionId = (typeof SECTIONS)[number]['id'];

/** `tools` are tools the CV lists (and Upwork) that suit each part of the work. */
export const services = [
  {
    title: 'Lead research',
    text: 'Daily review of the Upwork job feed and invitations, filtered for fit before any time is spent on a proposal.',
    points: ['Job-feed and invite triage', 'Fit, scope and timeline checks', 'A shortlist worth bidding on'],
    tools: ['Upwork', 'Excel', 'Google Workspace'],
  },
  {
    title: 'Prospect qualification',
    text: 'Reading each client’s history, budget signals and competition, so only real opportunities get a proposal.',
    points: ['Client history and hiring signals', 'Budget, scope and competition check', 'The best-matched profile chosen'],
    tools: ['Upwork', 'HubSpot', 'Zoho CRM'],
  },
  {
    title: 'Tailored proposals',
    text: 'Proposals built from the client’s requirements: their problem first, then a clear, relevant plan.',
    points: ['Requirement analysis', 'Problem-first structure', 'Profile-specific positioning'],
    tools: ['ChatGPT', 'Grammarly AI', 'Google Workspace'],
  },
  {
    title: 'Follow-ups',
    text: 'Timely, personalised follow-ups that keep active threads moving instead of letting them go cold.',
    points: ['Daily thread monitoring', 'Personalised messages', 'Meetings booked when a lead is ready'],
    tools: ['Upwork', 'Slack', 'Calendly'],
  },
  {
    title: 'Pipeline management',
    text: 'Every opportunity tracked from invite to discussion, with daily end-of-day reporting.',
    points: ['Invite and bid tracking', 'Stage updates for each lead', 'Daily EOD reports'],
    tools: ['HubSpot', 'Trello', 'Notion', 'Excel'],
  },
  {
    title: 'Client coordination',
    text: 'Clear communication between the client and the internal team once work begins.',
    points: ['Stakeholder communication', 'Hand-off to the delivery team', 'Progress monitoring'],
    tools: ['Slack', 'Google Meet', 'Asana'],
  },
];

export const processSteps = [
  { n: '01', title: 'Research', text: 'Scan the feed and invitations; check scope, budget, timeline and competition.', checks: ['Job feed and invitations triaged', 'Scope, budget and timeline checked', 'Competition checked'] },
  { n: '02', title: 'Qualify', text: 'Keep only the jobs that fit, and match each to the strongest profile.', checks: ['Client history and hiring signals read', 'Fit confirmed before any bid', 'Best-matched profile chosen'] },
  { n: '03', title: 'Propose', text: 'Write a tailored proposal around the client’s actual problem.', checks: ['Requirements analysed', 'Client’s problem put first', 'Positioned for the chosen profile'] },
  { n: '04', title: 'Follow up', text: 'Keep every active thread moving with timely, personal follow-ups.', checks: ['Threads monitored daily', 'Messages personalised', 'Meetings booked when a lead is ready'] },
  { n: '05', title: 'Coordinate', text: 'Hand qualified clients to the team, keep communication clear, report daily.', checks: ['Handed off to the delivery team', 'Stakeholders kept informed', 'End-of-day report filed'] },
];

export type Basis = 'verified' | 'cv' | 'placeholder';

export type CaseStudy = {
  id: string;
  title: string;
  context: string;
  basis: Basis;
  challenge: string;
  action: string[];
  outcome: string[];
  /** Tools and practices involved, as named in the CV or the report. */
  tags: string[];
};

export const cases: CaseStudy[] = [
  {
    id: 'sprint',
    title: 'Two-week bidding sprint across nine profiles',
    context: 'EurosHub · 15–27 Aug 2026',
    basis: 'verified',
    challenge: 'Keep invitations, bids and follow-ups moving across nine Upwork profiles at once, without losing quality or reporting discipline.',
    action: [
      'Researched the job feed daily and checked scope and timeline before every bid.',
      'Matched each opportunity to the most relevant profile.',
      'Filed an end-of-day report every working day in the required format.',
    ],
    outcome: ['59 bids submitted', '160+ client follow-ups', '7+ leads moved to discussion or a test task', 'EOD reports on 10 of 10 working days'],
    tags: ['Upwork', '9 profiles', 'EOD reports'],
  },
  {
    id: 'followups',
    title: 'Personalised follow-up programme',
    context: 'EurosHub · Aug 2026',
    basis: 'verified',
    challenge: 'Active threads across many profiles go cold without steady, relevant follow-up.',
    action: [
      'Monitored every active thread daily.',
      'Wrote follow-ups that referenced each client’s specific project.',
      'Booked a client meeting without being prompted.',
    ],
    outcome: ['160+ follow-ups logged in the period, most of them personalised', '7+ leads in discussion or test-task stage'],
    tags: ['Upwork', 'Client threads', 'Meetings'],
  },
  {
    id: 'cel',
    title: 'Outreach and brand support',
    context: 'CEL · Jan 2023 – Sep 2024',
    basis: 'cv',
    challenge: 'Support business development while keeping the brand visible and consistent.',
    action: ['Managed client communications and supported outreach.', 'Designed marketing materials and social content.', 'Coordinated with creative and technical teams.'],
    outcome: ['[Placeholder] Results were not quantified in the source documents. Add a verified outcome here.'],
    tags: ['Outreach', 'Graphic design', 'Social media'],
  },
  {
    id: 'client',
    title: '[Placeholder] Client case study',
    context: 'Add with the client’s permission',
    basis: 'placeholder',
    challenge: '[Placeholder] The client’s situation before the engagement.',
    action: ['[Placeholder] What was researched, proposed and coordinated.'],
    outcome: ['[Placeholder] A verified, client-approved result.'],
    tags: [],
  },
];

/** Facts not yet documented. Shown as labelled placeholders, never filled with guesses. */
export const placeholders = [
  { label: 'Job Success Score', note: 'Add when verified' },
  { label: 'Client testimonials', note: 'Add approved quotes' },
  { label: 'Lifetime totals', note: 'Only period results are published' },
  { label: 'Upwork profile link', note: 'Add the public profile URL' },
];
