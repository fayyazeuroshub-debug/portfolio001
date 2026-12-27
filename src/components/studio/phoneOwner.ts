/**
 * Owner only: the desk phone's "Connect phone" panel is hidden from visitors. It is turned on in one browser by
 * opening the page once with #desk-phone-owner (kept in this browser's storage), and off again with #desk-phone-visitor.
 * It only changes what this browser shows; pairing still needs the owner's phone and its app.
 */
export const OWNER_KEY = 'mf-ops-v1:phone-owner';

export function ownerEnabled() {
  try {
    const h = location.hash;
    if (h === '#desk-phone-owner' || h === '#desk-phone-visitor') {
      if (h === '#desk-phone-owner') localStorage.setItem(OWNER_KEY, '1');
      else localStorage.removeItem(OWNER_KEY);
      history.replaceState(null, '', location.pathname + location.search);
    }
    return localStorage.getItem(OWNER_KEY) === '1';
  } catch {
    return false;
  }
}
