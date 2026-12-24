/**
 * VERIFIED PROFILE DATA — source: Muhammad Fayyaz's CV.
 * Nothing here is invented. Private details (home area, referee) are intentionally omitted.
 */

export const profile = {
  name: 'Muhammad Fayyaz',
  title: 'AI Researcher | Business Development Executive',
  positioning: ['Upwork Operations', 'Business Development', 'Client Acquisition', 'AI Research', 'Digital Growth'],
  location: 'Pakistan',
  timezone: 'Asia/Karachi',
  email: 'muhammadffayyaz@gmail.com',
  phone: '+92 310 8801562',
  linkedin: 'https://www.linkedin.com/in/muhammad-ffayyaz/',
  photo: '/images/muhammad-fayyaz.jpg',
  summary:
    'Business development professional with 3+ years of experience in client outreach, freelance bidding and proposal writing. Combines a computer science background with experience coordinating client requests across technical and creative teams.',
  availability: 'Open to business development and Upwork operations roles',
  /** What the site shows for location: the country only. */
  region: 'Pakistan',
};

export type Role = {
  id: string;
  org: string;
  place: string;
  role: string;
  alt?: string;
  start: string; // YYYY-MM
  end: string; // YYYY-MM
  label: string;
  summary: string;
  responsibilities: string[];
  tags: string[];
};

export const roles: Role[] = [
  {
    id: 'euroshub',
    org: 'EurosHub',
    place: 'Pakistan',
    role: 'AI Researcher & Business Developer',
    alt: 'Business Development Executive',
    start: '2024-09',
    end: 'present',
    label: 'Sep 2024 – Present',
    summary:
      'Evaluates freelance opportunities, writes tailored proposals and gives clients a consistent point of contact from initial inquiry through delivery.',
    responsibilities: [
      'Reviewed listings across freelance platforms to shortlist projects that matched the team’s services.',
      'Clarified project scope with clients and coordinated follow-up with the delivery team.',
    ],
    tags: ['Upwork bidding', 'Proposals', 'Client acquisition', 'Stakeholder comms', 'Project monitoring'],
  },
  {
    id: 'cel',
    org: 'CEL',
    place: '—',
    role: 'Business Development & Graphic Design Associate',
    start: '2023-01',
    end: '2024-09',
    label: 'Jan 2023 – Sep 2024',
    summary:
      'Coordinated with two teams, creative and technical, to turn client requests into promotional materials and social media content.',
    responsibilities: [
      'Supported business development campaigns through direct outreach and inquiry follow-up.',
      'Prepared branded marketing materials for prospective clients and coordinated project tasks.',
    ],
    tags: ['Client relations', 'Outreach', 'Graphic design', 'Social media', 'Campaigns'],
  },
];

export const education = {
  degree: 'Bachelor of Science (BS) in Computer Science',
  school: 'Fauji Foundation University (FURC)',
  period: '2012 – 2016',
  /** Shown on the site (no city). */
  schoolShort: 'Fauji Foundation University (FURC)',
};

export const languages = [
  { name: 'English', read: true, write: true, speak: true },
  { name: 'Urdu', read: true, write: true, speak: true },
  { name: 'Punjabi', read: true, write: true, speak: true },
  { name: 'Arabic', read: true, write: true, speak: false },
];

/** Selected achievements, as in the CV of December 2026. */
export const achievements: { title: string; text: string }[] = [
  { title: 'Freelance bidding', text: 'At EurosHub, evaluated freelance opportunities and wrote tailored proposals explaining how the team would meet each client’s requirements.' },
  { title: 'Client communication', text: 'Gave clients a consistent point of contact from initial inquiry through delivery, relaying their priorities to project teams and reporting progress back to them.' },
  { title: 'Campaign coordination', text: 'Coordinated with two teams at CEL, creative and technical, to turn client requests into promotional materials and social media content.' },
];

/** Skills and tools as the CV of December 2026 lists them. */
export const cvSkills: { title: string; items: string[] }[] = [
  { title: 'Client acquisition', items: ['Prospecting', 'Opportunity assessment', 'Freelance bidding', 'Proposal writing'] },
  { title: 'Client relations', items: ['Requirements analysis', 'Inquiry handling', 'Client follow-up', 'Stakeholder communication'] },
  { title: 'Reporting', items: ['Performance tracking', 'Dashboard creation', 'Data analysis'] },
];
export const cvTools: { title: string; items: string[] }[] = [
  { title: 'Customer relationship management (CRM)', items: ['HubSpot', 'Zoho CRM'] },
  { title: 'Reporting and proposals', items: ['Microsoft Excel (PivotTables, VLOOKUP)', 'Word', 'PowerPoint'] },
  { title: 'Meetings and project coordination', items: ['Calendly', 'Google Meet', 'Trello', 'Asana'] },
];

/** The wider toolset shown in the Tools section (from the earlier, longer CV). */
export const skillGroups: { title: string; items: string[] }[] = [
  { title: 'Project & IT Management', items: ['Trello', 'Asana', 'Monday.com', 'Notion', 'Zoho CRM', 'HubSpot', 'MS Office', 'Google Workspace', 'Jira'] },
  { title: 'Data & Analytics', items: ['Google Analytics', 'Excel (Pivot Tables, VLOOKUP)', 'Reporting & Dashboards', 'Performance Tracking'] },
  { title: 'Digital Systems & Administration', items: ['Scheduling', 'Document Management', 'Travel Coordination', 'Data Entry', 'Workflow Automation', 'IT Support Coordination'] },
  { title: 'Design & Content', items: ['Canva', 'Adobe Photoshop (Advanced)', 'Illustrator (Basic)', 'CapCut', 'Newsletter Design', 'A/B Testing', 'Content Planning'] },
  { title: 'Communication & Collaboration', items: ['Slack', 'Google Meet', 'Calendly', 'Client Communication', 'Live Chat', 'Inquiry Handling', 'Complaint Resolution'] },
  { title: 'AI & Automation', items: ['ChatGPT', 'Grammarly AI', 'Jasper', 'Copy.ai', 'Notion AI', 'Canva AI', 'Pictory', 'InVideo', 'Microsoft Copilot', 'Google Gemini', 'Quillbot', 'ElevenLabs (Expert)'] },
];

/** Current month as YYYY-MM. */
export function nowYM() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Months between two YYYY-MM strings ("present" = this month). */
export function monthsBetween(start: string, endIn: string) {
  const end = endIn === 'present' ? nowYM() : endIn;
  const [sy, sm] = start.split('-').map(Number);
  const [ey, em] = end.split('-').map(Number);
  return (ey - sy) * 12 + (em - sm);
}

export const careerMonths = monthsBetween('2023-01', 'present'); // Jan 2023 to the current month
const fmtMonths = (m: number) => `${Math.floor(m / 12)} yrs ${m % 12} mos`;
export const careerLabel = fmtMonths(careerMonths);

/** Upwork bidding & invitation work at EurosHub, Sep 2024 to the current month. */
export const upworkMonths = monthsBetween('2024-09', 'present');
export const upworkLabel = fmtMonths(upworkMonths);
export const upworkYearsShort = `${Math.floor(upworkMonths / 12)}+ yrs`;
