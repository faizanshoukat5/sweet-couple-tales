import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { lightPerson, personName, resolvePerson, type ChatPerson, type ChatProfile } from '@/lib/chatPeople';

const COLUMNS = 'avatar_url, avatar_emoji, display_name, email';

// What was read last time, so the pictures are on the very first frame when the chat opens again (the refresh below then
// only changes them if they really changed: a new profile photo shows up the next time the chat opens).
const seen = new Map<string, ChatProfile>();

async function loadProfile(userId: string): Promise<ChatProfile | null> {
  try {
    const { data, error } = await supabase.from('profiles').select(COLUMNS).eq('user_id', userId).maybeSingle();
    if (error || !data) return null;
    return data as ChatProfile;
  } catch {
    return null;
  }
}

/** The two people in the chat, ready to draw: each with the picture from their own profile. */
export function useChatPeople(myId: string | undefined, partnerId: string | null) {
  const [mine, setMine] = useState<ChatProfile | null>(() => (myId ? seen.get(myId) ?? null : null));
  const [theirs, setTheirs] = useState<ChatProfile | null>(() => (partnerId ? seen.get(partnerId) ?? null : null));

  useEffect(() => {
    if (!myId) { setMine(null); return; }
    setMine(seen.get(myId) ?? null);
    let cancelled = false;
    void loadProfile(myId).then(p => { if (p) seen.set(myId, p); if (!cancelled && p) setMine(p); });
    return () => { cancelled = true; };
  }, [myId]);

  useEffect(() => {
    if (!partnerId) { setTheirs(null); return; }
    setTheirs(seen.get(partnerId) ?? null);
    let cancelled = false;
    void loadProfile(partnerId).then(p => { if (p) seen.set(partnerId, p); if (!cancelled && p) setTheirs(p); });
    return () => { cancelled = true; };
  }, [partnerId]);

  const me = useMemo<ChatPerson>(() => lightPerson(resolvePerson(mine, 'You')), [mine]);
  const partner = useMemo<ChatPerson>(() => lightPerson(resolvePerson(theirs, 'Your partner')), [theirs]);
  const partnerName = personName(theirs, 'Your Partner');

  return { me, partner, partnerName };
}
