/**
 * The "Forgot password?" email signs you in and adds `type=recovery` to the address. The Supabase client reads and then
 * removes that part of the address as it starts, so it is noted here first: main.tsx imports this file before anything else.
 */
const KEY = 'cc_password_reset';
const hash = typeof window === 'undefined' ? '' : window.location.hash;

const remember = () => { try { sessionStorage.setItem(KEY, '1'); } catch { /* private mode: it lasts until a refresh */ } };

if (/[#&]type=recovery(&|$)/.test(hash)) remember();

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
