/**
 * VERIFIED COUNTS — source: EurosHub's internal Google Sheet "EurosHub - Bidding (Responses)",
 * tabs "Bidding" and "Invites", read (view only) on 15 December 2026.
 * Only rows whose "Submitted by" / "Invite Submitted by" is Fayyaz are counted.
 * Private and NOT published: client names, Upwork profile names, job links, cover letters,
 * other team members' names and counts, and the submitter email.
 * These are dated log counts, not lifetime totals and not earnings.
 */

export const PIPELINE_SOURCE = 'EurosHub bidding sheet (internal log), read 15 Dec 2026';

export const bidLog = {
  period: '20 Jan – 1 Oct 2026',
  logged: 760,
  training: 67,
  /** Status recorded on those rows when the sheet was read. */
  status: [
    { label: 'Sent', value: 465 },
    { label: 'Viewed by the client', value: 110 },
    { label: 'In discussion', value: 24 },
    { label: 'Marked “Client won”', value: 8 },
    { label: 'Lost', value: 86 },
  ],
  /** Rows per month (Oct 2026 holds only the first day). */
  months: [
    { m: 'Jan', n: 17 },
    { m: 'Feb', n: 16 },
    { m: 'Mar', n: 41 },
    { m: 'Apr', n: 66 },
    { m: 'May', n: 59 },
    { m: 'Jun', n: 153 },
    { m: 'Jul', n: 165 },
    { m: 'Aug', n: 150 },
    { m: 'Sep', n: 91 },
  ],
};

export const inviteLog = {
  period: '14 May – 26 Aug 2026',
  handled: 266,
  status: [
    { label: 'Accepted', value: 1 },
    { label: '1st follow-up done', value: 36 },
    { label: '2nd follow-up done', value: 30 },
    { label: 'In discussion', value: 48 },
    { label: 'Marked “Client won”', value: 38 },
    { label: 'Lost', value: 113 },
  ],
  /** Rows where the sheet's "Client closed by" column names him. */
  closedByHim: 6,
};

/** Job categories he bid in, most rows first (category names only). */
export const bidCategories = ['Graphic design', 'Virtual assistant', 'Video editing', 'Pitch decks', 'Admin support', 'Website development', 'CRM'];
