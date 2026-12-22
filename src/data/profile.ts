/**
 * VERIFIED PROFILE DATA — source: Muhammad Fayyaz's CV.
 * Nothing here is invented. Private details (home area, referee) are intentionally omitted.
 */

export const profile = {
  name: 'Muhammad Fayyaz',
  title: 'AI Researcher | Business Development Executive',
  positioning: ['Upwork Operations', 'Business Development', 'Client Acquisition', 'AI Research', 'Digital Growth'],
  location: 'Rawalpindi, Pakistan',
  timezone: 'Asia/Karachi',
  email: 'muhammadffayyaz@gmail.com',
  phone: '+92 310 8801562',
  linkedin: 'https://www.linkedin.com/in/muhammad-ffayyaz/',
  photo: '/images/muhammad-fayyaz.jpg',
  summary:
    'A creative, technology-oriented professional who combines AI tools, graphic design and business development to build engaging digital content, practical solutions and long-term client relationships — with strong problem-solving, communication and adaptability.',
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
      'Manages client communications, identifies business opportunities and executes strategic bidding across freelance platforms.',
    responsibilities: [
      'Analysed client requirements and developed tailored proposals.',
      'Executed strategic bidding activities across freelance platforms.',
      'Coordinated with internal teams to ensure effective project execution.',
      'Managed client relationships and facilitated clear stakeholder communication.',
      'Monitored project progress and supported smooth project delivery.',
      'Focused on business growth, client acquisition and long-term relationships.',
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
      'Contributed to business development and creative operations: client communications, outreach and project coordination.',
    responsibilities: [
      'Managed client communications and supported business outreach.',
      'Coordinated project-related activities.',
      'Developed marketing materials and designed branded graphics.',
      'Created social media content to enhance brand visibility.',
      'Supported promotional campaigns and maintained client engagement.',
      'Collaborated with creative and technical teams for efficient execution.',
    ],
    tags: ['Client relations', 'Outreach', 'Graphic design', 'Social media', 'Campaigns'],
  },
];

export const education = {
  degree: 'Bachelor of Science (BS) in Computer Science',
  school: 'Fauji Foundation University, Rawalpindi Campus (FURC)',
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
