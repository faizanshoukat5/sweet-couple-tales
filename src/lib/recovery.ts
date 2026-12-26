/**
 * The "Forgot password?" email signs you in and adds `type=recovery` to the address. The Supabase client reads and then
 * removes that part of the address as it starts, so it is noted here first: main.tsx imports this file before anything else.
 */
// (a new name: tabs that the old one left stuck on the password screen are freed by it)
const KEY = 'cc_reset_link';
const hash = typeof window === 'undefined' ? '' : window.location.hash;
const query = typeof window === 'undefined' ? '' : window.location.search;

const remember = () => { try { sessionStorage.setItem(KEY, '1'); } catch { /* private mode: it lasts until a refresh */ } };

if (/[#&]type=recovery(&|$)/.test(hash)) remember();

/**
 * True only in the tab an email link was opened in. Supabase tells every open tab of the site that a reset has begun, and
 * the others must not act on it: they would stay on the password screen even after it was saved elsewhere.
 */
export const openedEmailLink = /[#&]type=recovery(&|$)/.test(hash) || /[?&]code=/.test(query);

/** the link in the email was already used, or is too old */
export const resetLinkExpired = /[#&]error_code=otp_expired(&|$)/.test(hash);

/** true from opening a reset link until the new password is saved (a refresh keeps it) */
export function resettingPassword(): boolean {
  try { return sessionStorage.getItem(KEY) === '1'; } catch { return /type=recovery/.test(hash); }
}

export const startPasswordReset = remember;

export function endPasswordReset() {
  try { sessionStorage.removeItem(KEY); } catch { /* nothing was saved */ }
}
