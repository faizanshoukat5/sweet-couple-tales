import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { isEmptyLook, lightPerson, personName, readLook, resolvePerson, writeLook, type ChatPerson, type ChatProfile, type PartnerLook } from '@/lib/chatPeople';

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

/**
 * The two people in the chat, ready to draw: you, your partner (with the picture YOU chose for them, if any) and what it takes
 * to change that choice. `partnerOwn` is the partner's own profile picture, which the choice never replaces in the database.
 */
export function useChatPeople(myId: string | undefined, partnerId: string | null) {
  const [mine, setMine] = useState<ChatProfile | null>(() => (myId ? seen.get(myId) ?? null : null));
  const [theirs, setTheirs] = useState<ChatProfile | null>(() => (partnerId ? seen.get(partnerId) ?? null : null));
  const [look, setLookState] = useState<PartnerLook | null>(() => (myId && partnerId ? readLook(myId, partnerId) : null));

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

  // your choice for THIS partner (another partner, or another login on the same device, has its own)
  useEffect(() => {
    setLookState(myId && partnerId ? readLook(myId, partnerId) : null);
  }, [myId, partnerId]);

  /** keeps the choice on this device; returns false when the device would not store it */
  const setLook = useCallback((next: PartnerLook | null): boolean => {
    if (!myId || !partnerId) return false;
    const saved = writeLook(myId, partnerId, next);
    // shown for this visit even if the device refused to keep it
    setLookState(isEmptyLook(next) ? null : next);
    return saved;
  }, [myId, partnerId]);

  const me = useMemo<ChatPerson>(() => lightPerson(resolvePerson(mine, null, 'You')), [mine]);
  const partner = useMemo<ChatPerson>(() => lightPerson(resolvePerson(theirs, look, 'Your partner')), [theirs, look]);
  const partnerOwn = useMemo<ChatPerson>(() => lightPerson(resolvePerson(theirs, null, 'Your partner')), [theirs]);
  const partnerName = personName(theirs, 'Your Partner');

  return { me, partner, partnerOwn, partnerName, look, setLook };
}
