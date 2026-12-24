/**
 * Who the chat shows next to each message. Everyone's picture is the one in their own profile (`profiles.avatar_url` = a photo
 * as a data URL, or `avatar_emoji`), and only they can change it.
 */

export interface ChatProfile {
  avatar_url?: string | null;
  avatar_emoji?: string | null;
  display_name?: string | null;
  email?: string | null;
}

/** what an avatar needs to be drawn (the shape <PersonAvatar> takes) */
export interface ChatPerson {
  url: string | null;
  emoji: string | null;
  name: string;
}

/** the name a person goes by: their display name, else their email, else the fallback */
export const personName = (p: ChatProfile | null | undefined, fallback: string) => p?.display_name?.trim() || p?.email?.trim() || fallback;

/** the picture to draw */
export function resolvePerson(profile: ChatProfile | null | undefined, fallbackName: string): ChatPerson {
  return { url: profile?.avatar_url || null, emoji: profile?.avatar_emoji || null, name: personName(profile, fallbackName) };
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
