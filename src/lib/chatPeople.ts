/**
 * Who the chat shows next to each message: your picture, your partner's picture, and the one thing you can change,
 * which picture YOU see for your partner.
 *
 * Everyone's real picture is their profile (`profiles.avatar_url` = a photo as a data URL, or `avatar_emoji`). On top of that you
 * can pick something else for your partner (a photo from your gallery or an emoji). That choice is only yours: it is kept on this
 * device, per partner, and the profile your partner uploaded is never touched.
 */

export interface ChatProfile {
  avatar_url?: string | null;
  avatar_emoji?: string | null;
  display_name?: string | null;
  email?: string | null;
}

/** what you picked for your partner: a photo OR an emoji (never both) */
export interface PartnerLook {
  photo?: string;
  emoji?: string;
}

/** what an avatar needs to be drawn (the shape <PersonAvatar> takes) */
export interface ChatPerson {
  url: string | null;
  emoji: string | null;
  name: string;
}

/** the name a person goes by: their display name, else their email, else the fallback */
export const personName = (p: ChatProfile | null | undefined, fallback: string) => p?.display_name?.trim() || p?.email?.trim() || fallback;

/** the picture to draw: your choice for your partner wins over their own profile picture */
export function resolvePerson(profile: ChatProfile | null | undefined, look: PartnerLook | null | undefined, fallbackName: string): ChatPerson {
  const name = personName(profile, fallbackName);
  if (look?.photo) return { url: look.photo, emoji: null, name };
  if (look?.emoji) return { url: null, emoji: look.emoji, name };
  return { url: profile?.avatar_url || null, emoji: profile?.avatar_emoji || null, name };
}

// A profile picture is stored as a data URL (about 20-30 KB of text). The chat draws one next to EVERY message and loads the whole
// conversation, so a long chat would carry hundreds of copies of that text. Turning it into a short blob: link once lets all of
// them share one decoded picture. (If anything is off, the data URL itself is used, which always works.)
const shortLinks = new Map<string, string>();
export function shortUrl(url: string | null): string | null {
  if (!url || !url.startsWith('data:') || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return url;
  const have = shortLinks.get(url);
  if (have) return have;
  try {
    const comma = url.indexOf(',');
    const head = url.slice(5, comma); // "image/jpeg;base64"
    if (comma < 0 || !head.endsWith(';base64')) return url;
    const bin = atob(url.slice(comma + 1));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const link = URL.createObjectURL(new Blob([bytes], { type: head.slice(0, -7) }));
    shortLinks.set(url, link);
    return link;
  } catch {
    return url;
  }
}

/** the same person with the picture as a short link, for drawing many times */
export const lightPerson = (p: ChatPerson): ChatPerson => ({ ...p, url: shortUrl(p.url) });

/** a look that holds neither a photo nor an emoji is no look at all */
export const isEmptyLook = (look: PartnerLook | null | undefined) => !look || (!look.photo && !look.emoji);

// ─── kept on this device ────────────────────────────────────────────────────
export const lookKey = (me: string, partner: string) => `cc_chat_partner_look_v1:${me}:${partner}`;

export function readLook(me: string, partner: string): PartnerLook | null {
  try {
    const raw = JSON.parse(localStorage.getItem(lookKey(me, partner)) || 'null');
    if (!raw || typeof raw !== 'object') return null;
    const look: PartnerLook = {};
    if (typeof raw.photo === 'string' && raw.photo.startsWith('data:image/')) look.photo = raw.photo;
    else if (typeof raw.emoji === 'string' && raw.emoji) look.emoji = raw.emoji;
    return isEmptyLook(look) ? null : look;
  } catch {
    return null;
  }
}

/** saves it (null = back to their own picture). Returns false when the device refused (storage full or blocked). */
export function writeLook(me: string, partner: string, look: PartnerLook | null): boolean {
  try {
    if (isEmptyLook(look)) localStorage.removeItem(lookKey(me, partner));
    else localStorage.setItem(lookKey(me, partner), JSON.stringify(look));
    return true;
  } catch {
    return false;
  }
}
