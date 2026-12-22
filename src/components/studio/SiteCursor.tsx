'use client';

import { DeskCursor, useDeskCursor } from './DeskCursor';

/** The square cursor for the whole page, on devices with a fine pointer that can hover. */
export function SiteCursor() {
  const on = useDeskCursor();
  return <DeskCursor on={on} />;
}
