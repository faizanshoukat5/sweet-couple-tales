import { supabase } from '@/integrations/supabase/client';
import { getSignedChatAttachmentUrl } from '@/utils/getSignedChatAttachmentUrl';
import type { ChatRow } from '@/lib/chatOrder';

/**
 * Keeps the couple's conversation ready BEFORE the chat is opened, so opening it shows the messages straight away instead
 * of an empty screen that fills in a moment later:
 *
 *  - the dashboard fetches the whole conversation in the background as soon as it knows who the partner is (and again
 *    whenever the live connection sees a change while the chat is closed)
 *  - the chat starts from what is cached, then re-checks the database and merges what is new
 *  - the links of the newest photos are signed ahead of time too, so pictures are there when the chat opens
 *
 * Everything is kept in memory only: nothing about the chat is ever written to the device's storage, and it is gone as
 * soon as the page is closed or you sign out.
 */

export type CachedRow = ChatRow & { attachment_url?: string | null };

const conversations = new Map<string, CachedRow[]>();
const inflight = new Map<string, Promise<CachedRow[] | null>>();
const key = (me: string, partner: string) => `${me}:${partner}`;

/** how many chats are open on screen right now (while one is, it keeps itself up to date and nobody needs to prefetch) */
let viewers = 0;
export const chatViewers = {
  enter(): () => void {
    viewers += 1;
    let left = false;
    return () => { if (!left) { left = true; viewers -= 1; } };
  },
  any: () => viewers > 0,
};

export function cachedConversation<T extends CachedRow>(me: string, partner: string): T[] | null {
  return (conversations.get(key(me, partner)) as T[] | undefined) ?? null;
}

export function rememberConversation<T extends CachedRow>(me: string, partner: string, rows: T[]) {
  conversations.set(key(me, partner), rows);
}

/**
 * The whole conversation, oldest first; null when the database could not be reached. Callers at the same moment share one
 * request, EXCEPT `fresh` ones: a request already on its way started before whatever just changed (a read receipt, a new
 * message), so its answer may be out of date, and sharing it used to make that change vanish until the next check. A fresh
 * call waits for the one on its way and then asks again.
 */
export function fetchConversation<T extends CachedRow>(me: string, partner: string, fresh = false): Promise<T[] | null> {
  const k = key(me, partner);
  const running = inflight.get(k);
  if (running && !fresh) return running as Promise<T[] | null>;
  const ask = async (): Promise<CachedRow[] | null> => {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .or(`and(sender_id.eq.${me},receiver_id.eq.${partner}),and(sender_id.eq.${partner},receiver_id.eq.${me})`)
      .order('timestamp', { ascending: true });
    if (error || !data) return null;
    return data as unknown as CachedRow[];
  };
  const request: Promise<CachedRow[] | null> = (running ? running.then(ask, ask) : ask()).finally(() => {
    if (inflight.get(k) === request) inflight.delete(k);
  });
  inflight.set(k, request);
  return request as Promise<T[] | null>;
}

/** warm the cache while the chat is closed */
export async function prefetchConversation(me: string, partner: string) {
  const rows = await fetchConversation(me, partner);
  if (!rows || chatViewers.any()) return; // an open chat keeps the cache current by itself
  rememberConversation(me, partner, rows);
  // photos and voice notes need a signed link: do the newest ones now
  rows.filter(r => r.attachment_url).slice(-12).forEach(r => { void resolveSignedUrl(r.attachment_url as string); });
}

/* ---------------------------------------------------------------- attachment links */

const URL_LIFETIME_MS = 50 * 60 * 1000; // the links are signed for 60 minutes
const signed = new Map<string, { url: string; at: number }>();

/** a working link for an attachment if we already have one */
export function cachedSignedUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (raw.startsWith('http') && raw.includes('token=')) return raw; // already signed
  const hit = signed.get(raw);
  return hit && Date.now() - hit.at < URL_LIFETIME_MS ? hit.url : null;
}

/** turn what a message stores (a path in the chat_attachments bucket, or an older full URL to it) into a link that opens now */
export async function resolveSignedUrl(raw: string): Promise<string | null> {
  const have = cachedSignedUrl(raw);
  if (have) return have;
  let pathToSign = raw;
  if (raw.startsWith('http')) {
    const match = raw.match(/\/chat_attachments\/(.+)$/);
    if (!match) return raw; // some other link: use it as it is
    pathToSign = match[1];
  }
  const url = await getSignedChatAttachmentUrl(pathToSign);
  if (url) signed.set(raw, { url, at: Date.now() });
  return url;
}
