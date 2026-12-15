export type EcoNode = { id: string; label: string; pos: [number, number, number]; color: string };

export const ECO_NODES: EcoNode[] = [
  { id: 'research', label: 'Job research', pos: [-3.4, 1.1, 0.6], color: '#a9b878' },
  { id: 'invites', label: 'Invitations', pos: [-2.1, 2.2, -1.4], color: '#a9b878' },
  { id: 'fit', label: 'Fit check', pos: [-1.2, 0.9, 1.2], color: '#d9bd84' },
  { id: 'proposal', label: 'AI-assisted proposal', pos: [0.2, 2.0, -0.6], color: '#d9bd84' },
  { id: 'crm', label: 'CRM & pipeline', pos: [1.6, 0.8, 1.0], color: '#e9dcc0' },
  { id: 'followup', label: 'Follow-up engine', pos: [2.4, 2.3, -1.2], color: '#a9b878' },
  { id: 'handoff', label: 'Team hand-off', pos: [3.5, 1.2, 0.3], color: '#d9bd84' },
  { id: 'report', label: 'EOD reporting', pos: [0.4, 3.3, -2.4], color: '#e9dcc0' },
];

export const ECO_EDGES: [string, string][] = [
  ['research', 'fit'],
  ['invites', 'fit'],
  ['fit', 'proposal'],
  ['fit', 'crm'],
  ['proposal', 'crm'],
  ['crm', 'followup'],
  ['followup', 'handoff'],
  ['crm', 'handoff'],
  ['proposal', 'report'],
  ['followup', 'report'],
];

