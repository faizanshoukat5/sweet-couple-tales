/** The one rule for a new password, shared by "reset" and "change". Pure, so it can be tested on its own. */

/** the same minimum as signing up */
export const MIN_PASSWORD = 6;

/** what is wrong with the pair typed in, or null when it can be saved */
export function newPasswordProblem(password: string, again: string): string | null {
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  if (password !== again) return 'The two passwords are not the same.';
  return null;
}

/** whether this account signs in with a password (someone who only ever used Google has none to type) */
export function hasPassword(appMetadata: { provider?: string; providers?: string[] } | null | undefined): boolean {
  const list = appMetadata?.providers ?? (appMetadata?.provider ? [appMetadata.provider] : []);
  return list.length === 0 || list.includes('email');
}
