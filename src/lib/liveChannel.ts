import { supabase } from '@/integrations/supabase/client';

/**
 * `supabase.channel(name)` hands back the EXISTING channel when one with that name is still around, and a channel that is
 * already connected cannot get new listeners (it throws, or silently keeps the old ones). A leftover channel happens when
 * the code that owned it was reloaded (hot reload while developing) or a screen came back before the old connection was
 * fully closed. Close any such leftovers and wait until they are gone, so the new connection is a clean one.
 */
export async function removeStaleChannels(names: string[]): Promise<void> {
  const topics = new Set(names.map(n => `realtime:${n}`));
  const stale = supabase.getChannels().filter(c => topics.has(c.topic));
  if (stale.length === 0) return;
  await Promise.all(stale.map(c => supabase.removeChannel(c).catch(() => undefined)));
}

/**
 * Close the given channels (ignoring ones that are already gone) and wait until they are really removed. Used before building
 * a replacement: the library never re-joins a channel that ended up CLOSED (the server closed it, for example when the login
 * token ran out), so a dead channel has to be replaced by a new one.
 */
export async function closeChannels(channels: (import('@supabase/supabase-js').RealtimeChannel | null)[]): Promise<void> {
  await Promise.all(channels.map(c => (c ? supabase.removeChannel(c).catch(() => undefined) : undefined)));
}

/**
 * Make sure the live connection is about to use a current login token: an expired one is refused by the server and the
 * channel then never joins. Never throws and never waits long (the library's own token handling still applies).
 */
export async function refreshRealtimeToken(): Promise<void> {
  try {
    const slow = new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('slow')), 4000));
    const { data } = await Promise.race([supabase.auth.getSession(), slow]);
    const token = data.session?.access_token;
    if (token) await supabase.realtime.setAuth(token);
  } catch { /* carry on with whatever token the library has */ }
}
