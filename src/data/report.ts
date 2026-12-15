/**
 * VERIFIED SNAPSHOT — source: "Performance Summary Report", Muhammad Fayyaz,
 * Business Development Executive, EurosHub. Evaluation period 15–27 August 2026,
 * generated 27 August 2026, compiled from daily end-of-day (EOD) reports.
 * These are period results, NOT lifetime totals. Client names in the report are private and omitted.
 */

export const REPORT_PERIOD = '15–27 August 2026';

export const reportKpis = [
  { key: 'bids', label: 'Bids submitted', value: '59', note: 'Daily log sums to 59.' },
  { key: 'rate', label: 'Invite accept rate', value: '90%', note: 'As stated in the report; the invite base is not given. Not a general conversion rate.' },
  { key: 'followups', label: 'Client follow-ups', value: '160+', note: 'Mostly personalised, across all 9 profiles. Daily log sums to 163.' },
  { key: 'leads', label: 'Leads in discussion / test task', value: '7+', note: 'Moved to in-discussion or test-task stage during the period.' },
  { key: 'profiles', label: 'Upwork profiles actively worked', value: '9', note: 'Assigned profiles kept active during the period.' },
  { key: 'eod', label: 'EOD reports filed', value: '10/10', note: 'A report on every working day of the period.' },
  { key: 'rating', label: 'Overall self-rating', value: '8.3/10', note: 'Self-assessment in the report.' },
] as const;

export type DailyRow = { date: string; invites: number | null; bids: number; followUps: number };

export const dailyLog: DailyRow[] = [
  { date: '15 Aug', invites: 3, bids: 7, followUps: 13 },
  { date: '17 Aug', invites: 2, bids: 5, followUps: 21 },
  { date: '18 Aug', invites: 6, bids: 8, followUps: 18 },
  { date: '19 Aug', invites: 5, bids: 1, followUps: 20 },
  { date: '20 Aug', invites: 7, bids: 7, followUps: 23 },
  { date: '21 Aug', invites: 8, bids: 4, followUps: 24 },
  { date: '22 Aug', invites: 6, bids: 8, followUps: 6 },
  { date: '24 Aug', invites: null, bids: 4, followUps: 18 },
  { date: '25 Aug', invites: 9, bids: 7, followUps: 10 },
  { date: '26 Aug', invites: 3, bids: 8, followUps: 10 },
];

export const focusAreas = [
  { area: 'Work speed, consistency & timely execution', rating: 9, evidence: 'EOD filed every working day (10/10); invite volume climbed from 3 to 9/day with no reporting gaps.' },
  { area: 'Independent handling of responsibilities', rating: 8, evidence: 'Built a video script/card, maintained the invite tracker and booked a client meeting unprompted.' },
  { area: 'Timely monitoring & response to clients', rating: 8, evidence: '160+ follow-ups logged, mostly personalised, keeping every active thread across all 9 profiles moving.' },
  { area: 'Client communication & handling', rating: 8, evidence: '7+ leads pushed to in-discussion / test-task stage through direct, personalised engagement.' },
  { area: 'Adherence to processes & instructions', rating: 9, evidence: 'Every report used the required invite/bid/follow-up format with keyword, competition & profile-check fields.' },
  { area: 'Overall ownership of BD duties', rating: 8, evidence: 'Covered the full cycle — invites, bids, follow-ups, internal tasks — with scope/timeline checks before bidding.' },
];

export const reportHighlights = [
  'Active pipeline of 7+ leads in discussion or test-task stage (client names kept private).',
  '160+ client follow-ups, the large majority personalised, spanning all 9 assigned Upwork profiles.',
  'Loom video training in progress to prepare for direct client meetings (40–50% ready at report time).',
  'Consistent, process-compliant daily execution with full adherence to reporting requirements.',
];

export const dailyTotals = dailyLog.reduce(
  (a, r) => ({ invites: a.invites + (r.invites ?? 0), bids: a.bids + r.bids, followUps: a.followUps + r.followUps }),
  { invites: 0, bids: 0, followUps: 0 },
);

/** The report as a career-dashboard record (verified). */
export const verifiedPeriodRecord = {
  id: 'rpt-2026-08',
  period: '15–27 Aug 2026',
  start: '2026-08-15',
  end: '2026-08-27',
  workingDays: 10,
  bids: 59,
  followUps: 163,
  leads: 7,
  source: 'Performance Summary Report (EOD-based), generated 27 Aug 2026',
  status: 'verified' as const,
  locked: true,
};
