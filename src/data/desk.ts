/** The hero desk as a control surface: every object is an entry point into one window,
 *  "Fayyaz Ops OS", opened straight at the matching app. Kept free of three.js so the
 *  page can render the keyboard/touch buttons before the 3D scene loads. */

export type DeskApp =
  | 'overview'
  | 'bidding'
  | 'invites'
  | 'crm'
  | 'profiles'
  | 'projects'
  | 'followups'
  | 'ai'
  | 'analytics'
  | 'career'
  | 'cases'
  | 'contact'
  | 'notes';

export type DeskHotspot = {
  id: string;
  /** What the object is. */
  name: string;
  /** What clicking it does, shown in the tooltip and read by screen readers. */
  action: string;
  /** App opened in the desk computer ('home' = its desktop), or 'lamp' for the light toggle. */
  target: DeskApp | 'home' | 'lamp';
  glyph: string;
  /** Show a marker button over the object (duplicates of the same app stay click-only). */
  marker: boolean;
};

export const DESK_HOTSPOTS: DeskHotspot[] = [
  { id: 'monitor', name: 'Desk computer', action: 'Open Fayyaz Ops OS', target: 'home', glyph: '◎', marker: true },
  { id: 'keyboard', name: 'Keyboard', action: 'Draft a proposal', target: 'bidding', glyph: '✎', marker: true },
  { id: 'tray', name: 'Letter tray', action: 'Review invitations', target: 'invites', glyph: '✉', marker: true },
  { id: 'panel-invites', name: 'Invitations board', action: 'Review invitations', target: 'invites', glyph: '✉', marker: false },
  { id: 'panel-pipeline', name: 'Pipeline board', action: 'Open clients & CRM', target: 'crm', glyph: '◇', marker: true },
  { id: 'panel-analytics', name: 'Analytics board', action: 'See the verified report', target: 'analytics', glyph: '▥', marker: true },
  { id: 'panel-bids', name: 'Bids board', action: 'Open bidding & proposals', target: 'bidding', glyph: '✎', marker: false },
  { id: 'frame', name: 'Profile frame', action: 'Manage Upwork profiles', target: 'profiles', glyph: '◐', marker: true },
  { id: 'calendar', name: 'Desk calendar', action: 'Open projects & tasks', target: 'projects', glyph: '▦', marker: true },
  { id: 'phone', name: 'Phone', action: 'Check follow-ups', target: 'followups', glyph: '↻', marker: true },
  { id: 'orb', name: 'Gold orb', action: 'Open AI research', target: 'ai', glyph: '✦', marker: true },
  { id: 'plant', name: 'Olive plant', action: 'See career growth', target: 'career', glyph: '⌇', marker: true },
  { id: 'folders', name: 'Case folders', action: 'Read case studies', target: 'cases', glyph: '❏', marker: true },
  { id: 'cards', name: 'Business cards', action: 'Get in touch', target: 'contact', glyph: '☏', marker: true },
  { id: 'notebook', name: 'Notebook', action: 'Write a note', target: 'notes', glyph: '✐', marker: true },
  { id: 'lamp', name: 'Desk lamp', action: 'Turn the lamp on or off', target: 'lamp', glyph: '☼', marker: true },
];

export const hotspotById = (id: string) => DESK_HOTSPOTS.find((h) => h.id === id);
