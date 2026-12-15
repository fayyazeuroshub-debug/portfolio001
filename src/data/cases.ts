/** Case studies. Each one states its evidence basis. No invented outcomes. */
export type CaseStudy = {
  id: string;
  title: string;
  org: string;
  period: string;
  basis: 'verified' | 'cv' | 'simulated';
  summary: string;
  challenge: string;
  approach: string[];
  outcome: string[];
  tools: string[];
};

export const cases: CaseStudy[] = [
  {
    id: 'aug-sprint',
    title: 'Two-week Upwork bidding sprint',
    org: 'EurosHub',
    period: '15–27 Aug 2026',
    basis: 'verified',
    summary: 'A full business-development cycle across nine Upwork profiles, documented day by day in EOD reports.',
    challenge: 'Keep invites, bids and follow-ups moving across nine profiles at once without losing quality or reporting discipline.',
    approach: [
      'Researched the job feed daily and ran scope and timeline checks before every bid.',
      'Matched each opportunity to the most relevant of the nine profiles.',
      'Personalised most follow-ups instead of using templates.',
      'Filed an EOD report every working day in the required invite / bid / follow-up format, with keyword, competition and profile-check fields.',
    ],
    outcome: ['59 bids submitted', '90% invite accept rate (as stated in the report)', '160+ client follow-ups', '7+ leads moved to discussion or test task', '10/10 EOD reports filed'],
    tools: ['Upwork', 'Invite tracker', 'Google Workspace', 'Loom'],
  },
  {
    id: 'tracker',
    title: 'Invite tracker & EOD reporting discipline',
    org: 'EurosHub',
    period: 'Aug 2026',
    basis: 'verified',
    summary: 'A consistent reporting format that made daily bidding activity visible to management.',
    challenge: 'Management needed daily visibility of invites, bids and follow-ups across many profiles.',
    approach: [
      'Maintained the invite tracker independently.',
      'Used one fixed format for every report: invites, bids, follow-ups, keyword, competition and profile check.',
      'Flagged gaps honestly, for example a day where the invite count was not logged.',
    ],
    outcome: ['EOD filed on 10 of 10 working days', 'Process-adherence focus area rated 9/10 in the report'],
    tools: ['Google Sheets', 'Excel', 'Reporting & dashboards'],
  },
  {
    id: 'followup',
    title: 'Personalised follow-up programme',
    org: 'EurosHub',
    period: 'Aug 2026',
    basis: 'verified',
    summary: 'Turning first replies into real conversations through timely, specific follow-ups.',
    challenge: 'Active threads across nine profiles risk going cold without steady, relevant follow-up.',
    approach: [
      'Monitored every active thread daily.',
      'Wrote follow-ups that referenced each client’s specific project.',
      'Booked a client meeting without being prompted and prepared for direct client calls through Loom training.',
    ],
    outcome: ['160+ follow-ups logged in the period', '7+ leads in discussion or test-task stage'],
    tools: ['Upwork messages', 'Loom', 'Calendly'],
  },
  {
    id: 'cel-brand',
    title: 'Brand content & outreach support',
    org: 'CEL',
    period: 'Jan 2023 – Sep 2024',
    basis: 'cv',
    summary: 'Combining business outreach with design: marketing materials, branded graphics and social content.',
    challenge: 'Support business development while keeping the brand visible and consistent online.',
    approach: [
      'Managed client communications and supported business outreach.',
      'Designed branded graphics and developed marketing materials.',
      'Created social media content and supported promotional campaigns.',
      'Worked with creative and technical teams on project execution.',
    ],
    outcome: ['Outcomes were not quantified in the source documents, so no figures are shown.'],
    tools: ['Adobe Photoshop', 'Canva', 'Illustrator', 'CapCut'],
  },
  {
    id: 'ai-pipeline',
    title: 'AI-assisted bidding pipeline (concept)',
    org: 'Portfolio demonstration',
    period: '2026',
    basis: 'simulated',
    summary: 'A concept of how invite intake, fit checks, AI-drafted outlines, CRM logging and follow-ups connect into one workflow.',
    challenge: 'Repetitive intake work slows down the time from invite to a tailored, problem-first proposal.',
    approach: [
      'Trigger on a new invite, filter by a weighted fit score, then draft an outline.',
      'Log the opportunity to the CRM and queue a follow-up after a delay.',
      'Try it in the Workflow builder in Module 08. Runs are simulated in the browser.',
    ],
    outcome: ['Demonstration only; not a deployed system and no results are claimed.'],
    tools: ['Workflow automation', 'ChatGPT', 'Notion AI', 'Zoho CRM / HubSpot'],
  },
];
