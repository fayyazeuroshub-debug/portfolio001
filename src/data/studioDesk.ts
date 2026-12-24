/**
 * The Dealflow Studio desk as a control surface. Every object is a real button and opens one
 * window, "Dealflow OS", straight at the matching app. Kept free of three.js so the page can
 * render the keyboard/touch buttons before the 3D scene loads.
 *
 * Original design for this portfolio: our own objects, apps, wording and stages.
 */

export type OsApp = 'overview' | 'services' | 'cases' | 'process' | 'cv' | 'contact' | 'fit' | 'notes';

export const OS_APPS: { id: OsApp; n: string; label: string; blurb: string; glyph: string }[] = [
  { id: 'overview', n: '01', label: 'Report', blurb: 'Verified results, 15–27 Aug 2026', glyph: '▥' },
  { id: 'services', n: '02', label: 'Services', blurb: 'What I do in the pipeline', glyph: '◇' },
  { id: 'cases', n: '03', label: 'Case files', blurb: 'Work, with its evidence', glyph: '❏' },
  { id: 'process', n: '04', label: 'Process', blurb: 'From job post to conversation', glyph: '→' },
  { id: 'fit', n: '05', label: 'Fit check', blurb: 'Qualify a job post in six questions', glyph: '✓' },
  { id: 'cv', n: '06', label: 'CV', blurb: 'Experience, skills, download', glyph: '☰' },
  { id: 'contact', n: '07', label: 'Contact', blurb: 'Email, phone, a message', glyph: '✉' },
  { id: 'notes', n: '08', label: 'Notes', blurb: 'A scratch pad, saved in this browser', glyph: '✐' },
];

/** Panels that open on the desk itself (not in Dealflow OS). */
export type DeskPanelId = 'books' | 'papers' | 'keys';

export type DeskTarget = OsApp | DeskPanelId | 'home' | 'lamp' | 'drawer-top' | 'drawer-bottom' | 'drawer-low' | 'car';

export type DeskObject = {
  id: string;
  /** Legend letter, as on an architectural drawing. */
  key: string;
  name: string;
  /** What selecting it does: read out by screen readers and shown in the index. */
  action: string;
  target: DeskTarget;
  /** Only reachable while this drawer is open. */
  inside?: 'drawer-top' | 'drawer-bottom' | 'drawer-low';
};

/** One verified line shown beside an object on hover or focus (large screens). */
export const DESK_PEEK: Record<string, string> = {
  monitor: 'Portfolio overview · EurosHub, Sep 2024 – Present',
  lamp: 'Lamp',
  spares: 'Spare stationery',
  calendar: 'Report · 15–27 Aug 2026 · 59 bids, 160+ follow-ups',
  map: 'Services · lead research to follow-up',
  folio: 'Process · from job post to client conversation',
  keyboard: 'Desk keys · M  B  P  C  L  D  ← →',
  notebook: 'Notes · saved in this browser only',
  card: 'Contact · email, phone, LinkedIn',
  phone: 'Phone · email, call or LinkedIn',
  books: 'Skills · education · languages (from the CV)',
  papers: 'Bidding log · 760 bids, 20 Jan – 1 Oct 2026',
  car: 'Toy car · drag along its lane, or ← → Home End',
  'drawer-top': 'Bids · CV folder, proposal folio',
  'drawer-bottom': 'Clients · case files, contact cards',
  'drawer-low': 'Notes · skills books, notebook, pens',
  cv: 'CV folder · experience, skills, download',
  casefiles: 'Case files · work with its evidence',
};

export const DESK_OBJECTS: DeskObject[] = [
  { id: 'monitor', key: 'A', name: 'Monitor', action: 'Open the portfolio overview', target: 'home' },
  { id: 'calendar', key: 'B', name: 'Calendar', action: 'Open the verified report', target: 'overview' },
  { id: 'map', key: 'C', name: 'Lead map', action: 'Open services', target: 'services' },
  { id: 'keyboard', key: 'D', name: 'Keyboard', action: 'Show the desk keys', target: 'keys' },
  { id: 'papers', key: 'E', name: 'Pipeline papers', action: 'Read the dated bidding results', target: 'papers' },
  { id: 'lamp', key: 'F', name: 'Desk lamp', action: 'Turn the lamp on or off', target: 'lamp' },
  { id: 'car', key: 'G', name: 'Toy car', action: 'Drag it along the desk, or use the arrow keys, Home and End', target: 'car' },
  { id: 'phone', key: 'I', name: 'Phone', action: 'Open contact', target: 'contact' },
  { id: 'drawer-top', key: 'H', name: 'Bids drawer', action: 'Open or close the top drawer', target: 'drawer-top' },
  { id: 'drawer-bottom', key: 'J', name: 'Clients drawer', action: 'Open or close the middle drawer', target: 'drawer-bottom' },
  { id: 'drawer-low', key: 'K', name: 'Notes drawer', action: 'Open or close the bottom drawer', target: 'drawer-low' },
  // Kept in the drawers, so the desk top holds only what is in use.
  { id: 'cv', key: 'H1', name: 'CV folder', action: 'Open the CV', target: 'cv', inside: 'drawer-top' },
  { id: 'folio', key: 'H2', name: 'Proposal folio', action: 'Open the process', target: 'process', inside: 'drawer-top' },
  { id: 'casefiles', key: 'J1', name: 'Case files', action: 'Open the case files', target: 'cases', inside: 'drawer-bottom' },
  { id: 'card', key: 'J2', name: 'Contact cards', action: 'Open contact', target: 'contact', inside: 'drawer-bottom' },
  { id: 'books', key: 'K1', name: 'Skills books', action: 'Read skills, education and languages', target: 'books', inside: 'drawer-low' },
  { id: 'notebook', key: 'K2', name: 'Notebook', action: 'Write a note', target: 'notes', inside: 'drawer-low' },
];

export const deskObject = (id: string) => DESK_OBJECTS.find((o) => o.id === id);
export const appById = (id: OsApp) => OS_APPS.find((a) => a.id === id)!;
export const openedFrom = (app: OsApp) =>
  DESK_OBJECTS.filter((o) => o.target === app)
    .map((o) => o.name)
    .join(', ');

/** Scroll stages of the pinned hero: the camera moves from the room to the desk to the screen. */
export const DESK_STAGES = [
  { n: '01', label: 'Room', hint: 'The whole studio' },
  { n: '02', label: 'Desk', hint: 'Every object is a button' },
  { n: '03', label: 'Screen', hint: 'Open Dealflow OS' },
] as const;

/**
 * Desk keys: shortcuts that work while focus is anywhere in the desk section
 * (never inside a text field, and not while Dealflow OS is open).
 */
export const DESK_KEYS: { key: string; label: string; object: string }[] = [
  { key: 'M', label: 'Open the monitor (portfolio overview)', object: 'monitor' },
  { key: 'B', label: 'Open the skills books (bottom drawer)', object: 'books' },
  { key: 'P', label: 'Open the pipeline papers', object: 'papers' },
  { key: 'C', label: 'Pick up the phone (contact)', object: 'phone' },
  { key: 'L', label: 'Switch the lamp on or off', object: 'lamp' },
  { key: 'D', label: 'Open or close the bids drawer (CV, proposal)', object: 'drawer-top' },
  { key: '← →', label: 'Drive the toy car (when it is focused)', object: 'car' },
];

/** Toy car lane along the front of the desk, in desk units. */
export const CAR_MIN = 4;
export const CAR_MAX = 78;
/** Where the car rests before any scrolling: the start of its lane. Scrolling drives it forward from here. */
export const CAR_START = CAR_MIN;
/** Share of the scroll scene over which the car drives the whole lane. */
export const CAR_DRIVE_END = 0.45;
