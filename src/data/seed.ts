/**
 * SIMULATED DEMONSTRATION DATA.
 * Every record below is fictional and anonymised. It exists to demonstrate how the
 * operational workspace functions. It is not a record of real clients, jobs or results.
 */

export type ProposalStatus = 'Draft' | 'Submitted' | 'Viewed' | 'Interview' | 'Declined' | 'Archived';
export type Proposal = {
  id: string;
  job: string;
  category: string;
  profile: string;
  connects: number;
  fit: number;
  status: ProposalStatus;
  date: string;
  notes: string;
};

export type InviteStatus = 'New' | 'Accepted' | 'Declined' | 'Replied';
export type Invite = { id: string; job: string; category: string; profile: string; received: string; status: InviteStatus; priority: 'High' | 'Medium' | 'Low' };

export type Stage = 'Prospect' | 'Contacted' | 'In discussion' | 'Test task' | 'Won' | 'Lost';
export type Client = {
  id: string;
  name: string;
  industry: string;
  region: string;
  stage: Stage;
  source: 'Upwork invite' | 'Upwork proposal' | 'LinkedIn' | 'Referral';
  value: string;
  nextStep: string;
  notes: string;
  updated: string;
};

export type ProfileOp = {
  id: string;
  name: string;
  specialty: string;
  completeness: number;
  portfolioItems: number;
  lastUpdated: string;
  checklist: { label: string; done: boolean }[];
};

export type TaskStatus = 'Backlog' | 'In progress' | 'Review' | 'Done';
export type Task = { id: string; title: string; project: string; status: TaskStatus; priority: 'High' | 'Medium' | 'Low'; due: string; owner: string };

export type FollowUp = { id: string; client: string; channel: 'Upwork' | 'Email' | 'LinkedIn'; due: string; message: string; done: boolean; attempt: number };

export type FlowNodeType = 'trigger' | 'filter' | 'ai' | 'action' | 'delay';
export type FlowNode = { id: string; type: FlowNodeType; label: string; x: number; y: number };
export type FlowEdge = { id: string; from: string; to: string };
export type Workflow = { nodes: FlowNode[]; edges: FlowEdge[] };

export type CareerRecord = {
  id: string;
  period: string;
  start: string;
  end: string;
  workingDays: number;
  bids: number;
  followUps: number;
  leads: number;
  source: string;
  status: 'verified' | 'unverified';
  locked?: boolean;
};

export const PROFILES = ['Profile 01 · Web Dev', 'Profile 02 · UI/UX', 'Profile 03 · Branding', 'Profile 04 · Video', 'Profile 05 · Shopify', 'Profile 06 · Automation', 'Profile 07 · Mobile', 'Profile 08 · Data', 'Profile 09 · Marketing'];

export const seedProposals: Proposal[] = [
  { id: 'p1', job: 'Brand identity refresh for a wellness startup', category: 'Branding', profile: PROFILES[2], connects: 12, fit: 86, status: 'Interview', date: '2026-11-28', notes: 'Client asked for 2 logo directions before call.' },
  { id: 'p2', job: 'Shopify store speed and theme cleanup', category: 'Shopify', profile: PROFILES[4], connects: 8, fit: 78, status: 'Viewed', date: '2026-11-29', notes: '' },
  { id: 'p3', job: 'n8n automation for lead intake', category: 'Automation', profile: PROFILES[5], connects: 16, fit: 91, status: 'Submitted', date: '2026-11-30', notes: 'Problem-first opening, Loom offered.' },
  { id: 'p4', job: 'Explainer video, 60 seconds, SaaS onboarding', category: 'Video', profile: PROFILES[3], connects: 10, fit: 72, status: 'Submitted', date: '2026-12-01', notes: '' },
  { id: 'p5', job: 'Figma redesign of a booking dashboard', category: 'UI/UX', profile: PROFILES[1], connects: 14, fit: 83, status: 'Draft', date: '2026-12-02', notes: 'Need two relevant case links.' },
  { id: 'p6', job: 'React Native bug fixes, short contract', category: 'Mobile', profile: PROFILES[6], connects: 6, fit: 58, status: 'Declined', date: '2026-11-25', notes: 'Budget below scope.' },
  { id: 'p7', job: 'Looker Studio marketing dashboard', category: 'Data', profile: PROFILES[7], connects: 10, fit: 80, status: 'Viewed', date: '2026-12-03', notes: '' },
  { id: 'p8', job: 'Landing page for a fintech waitlist', category: 'Web Dev', profile: PROFILES[0], connects: 12, fit: 88, status: 'Submitted', date: '2026-12-04', notes: '' },
];

export const seedInvites: Invite[] = [
  { id: 'i1', job: 'Packaging design for a skincare line', category: 'Branding', profile: PROFILES[2], received: '2026-12-04', status: 'New', priority: 'High' },
  { id: 'i2', job: 'WordPress to Webflow migration', category: 'Web Dev', profile: PROFILES[0], received: '2026-12-04', status: 'Accepted', priority: 'Medium' },
  { id: 'i3', job: 'AI voice-over for course videos', category: 'Video', profile: PROFILES[3], received: '2026-12-03', status: 'Replied', priority: 'High' },
  { id: 'i4', job: 'Zapier → Make migration', category: 'Automation', profile: PROFILES[5], received: '2026-12-03', status: 'New', priority: 'Medium' },
  { id: 'i5', job: 'Social media carousel templates', category: 'Marketing', profile: PROFILES[8], received: '2026-12-02', status: 'Declined', priority: 'Low' },
  { id: 'i6', job: 'Mobile app onboarding screens', category: 'UI/UX', profile: PROFILES[1], received: '2026-12-02', status: 'Accepted', priority: 'High' },
];

export const seedClients: Client[] = [
  { id: 'c1', name: 'Client A (anonymised)', industry: 'Wellness', region: 'North America', stage: 'In discussion', source: 'Upwork invite', value: 'Fixed · mid', nextStep: 'Share 2 logo directions', notes: 'Prefers async Loom updates.', updated: '2026-12-04' },
  { id: 'c2', name: 'Client B (anonymised)', industry: 'SaaS', region: 'Europe', stage: 'Test task', source: 'Upwork proposal', value: 'Hourly', nextStep: 'Deliver test task by Fri', notes: '', updated: '2026-12-03' },
  { id: 'c3', name: 'Client C (anonymised)', industry: 'E-commerce', region: 'UK', stage: 'Contacted', source: 'LinkedIn', value: 'Retainer', nextStep: 'Follow-up #2', notes: 'Connected via shared group.', updated: '2026-12-02' },
  { id: 'c4', name: 'Client D (anonymised)', industry: 'Education', region: 'Middle East', stage: 'Prospect', source: 'Referral', value: 'Unknown', nextStep: 'Qualify scope', notes: '', updated: '2026-12-01' },
  { id: 'c5', name: 'Client E (anonymised)', industry: 'Fintech', region: 'North America', stage: 'Won', source: 'Upwork proposal', value: 'Fixed · small', nextStep: 'Kick-off brief to team', notes: 'Hand-off doc ready.', updated: '2026-11-30' },
  { id: 'c6', name: 'Client F (anonymised)', industry: 'Real estate', region: 'Australia', stage: 'Lost', source: 'Upwork invite', value: 'Fixed · mid', nextStep: '—', notes: 'Chose a lower bid.', updated: '2026-11-27' },
  { id: 'c7', name: 'Client G (anonymised)', industry: 'Logistics', region: 'Europe', stage: 'In discussion', source: 'Upwork invite', value: 'Hourly', nextStep: 'Book discovery call', notes: '', updated: '2026-12-04' },
];

export const seedProfiles: ProfileOp[] = PROFILES.map((name, i) => ({
  id: `pr${i + 1}`,
  name,
  specialty: name.split('· ')[1],
  completeness: [92, 88, 95, 80, 84, 90, 76, 82, 86][i],
  portfolioItems: [8, 6, 10, 5, 7, 6, 4, 5, 6][i],
  lastUpdated: ['2026-12-01', '2026-11-28', '2026-12-03', '2026-11-20', '2026-11-26', '2026-12-02', '2026-11-15', '2026-11-22', '2026-11-30'][i],
  checklist: [
    { label: 'Title matches target jobs', done: i !== 6 },
    { label: 'Overview opens with client problem', done: i % 3 !== 1 },
    { label: 'Portfolio refreshed this month', done: i % 2 === 0 },
    { label: 'Specialised profile keywords checked', done: true },
    { label: 'Availability badge set', done: i !== 3 },
  ],
}));

export const seedTasks: Task[] = [
  { id: 't1', title: 'Shortlist 10 automation jobs from feed', project: 'Daily bidding', status: 'In progress', priority: 'High', due: '2026-12-09', owner: 'MF' },
  { id: 't2', title: 'Write proposal: booking dashboard redesign', project: 'Daily bidding', status: 'Backlog', priority: 'High', due: '2026-12-09', owner: 'MF' },
  { id: 't3', title: 'Hand-off brief for fintech landing page', project: 'Client E onboarding', status: 'Review', priority: 'Medium', due: '2026-12-10', owner: 'MF' },
  { id: 't4', title: 'Refresh portfolio items on Profile 07', project: 'Profile ops', status: 'Backlog', priority: 'Medium', due: '2026-12-12', owner: 'MF' },
  { id: 't5', title: 'File EOD report', project: 'Reporting', status: 'Done', priority: 'High', due: '2026-12-08', owner: 'MF' },
  { id: 't6', title: 'Prepare test-task scope with design lead', project: 'Client B test task', status: 'In progress', priority: 'High', due: '2026-12-11', owner: 'Team' },
  { id: 't7', title: 'Update invite tracker sheet', project: 'Reporting', status: 'Done', priority: 'Low', due: '2026-12-08', owner: 'MF' },
];

export const seedFollowUps: FollowUp[] = [
  { id: 'f1', client: 'Client C (anonymised)', channel: 'LinkedIn', due: '2026-12-09', message: 'Shared a short audit idea relevant to their store.', done: false, attempt: 2 },
  { id: 'f2', client: 'Client A (anonymised)', channel: 'Upwork', due: '2026-12-09', message: 'Confirm time for the logo-direction review.', done: false, attempt: 1 },
  { id: 'f3', client: 'Client G (anonymised)', channel: 'Upwork', due: '2026-12-10', message: 'Propose two discovery-call slots.', done: false, attempt: 1 },
  { id: 'f4', client: 'Client D (anonymised)', channel: 'Email', due: '2026-12-12', message: 'Ask three scope questions before quoting.', done: false, attempt: 1 },
  { id: 'f5', client: 'Client B (anonymised)', channel: 'Upwork', due: '2026-12-07', message: 'Checked test-task brief received.', done: true, attempt: 1 },
];

export const seedWorkflow: Workflow = {
  nodes: [
    { id: 'n1', type: 'trigger', label: 'New Upwork invite', x: 40, y: 150 },
    { id: 'n2', type: 'filter', label: 'Fit score ≥ 70', x: 250, y: 150 },
    { id: 'n3', type: 'ai', label: 'Draft proposal outline', x: 440, y: 70 },
    { id: 'n4', type: 'action', label: 'Log to CRM', x: 440, y: 230 },
    { id: 'n5', type: 'delay', label: 'Wait 48 h', x: 630, y: 150 },
    { id: 'n6', type: 'action', label: 'Queue follow-up', x: 820, y: 150 },
  ],
  edges: [
    { id: 'e1', from: 'n1', to: 'n2' },
    { id: 'e2', from: 'n2', to: 'n3' },
    { id: 'e3', from: 'n2', to: 'n4' },
    { id: 'e4', from: 'n3', to: 'n5' },
    { id: 'e5', from: 'n4', to: 'n5' },
    { id: 'e6', from: 'n5', to: 'n6' },
  ],
};
