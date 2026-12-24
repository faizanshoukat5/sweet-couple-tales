import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toGender, type Gender } from '@/lib/cycleRole';

export interface CycleProfile {
  gender: Gender | null;
  /** false until the database has the column: the gender question and the partner reminder stay hidden until then */
  supported: boolean;
}

const UNSUPPORTED: CycleProfile = { gender: null, supported: false };
// kept between pages so someone following their partner never sees the tracker flash by first
const known = new Map<string, CycleProfile>();

/** save the answer on your own profile; false when it could not be stored */
export async function saveCycleProfile(userId: string, patch: { gender?: Gender }): Promise<boolean> {
  const { error } = await supabase.from('profiles').update(patch).eq('user_id', userId);
  if (error) { console.warn('Could not save your gender:', error.message); return false; }
  const before = known.get(userId) ?? { ...UNSUPPORTED, supported: true };
  known.set(userId, { gender: patch.gender ?? before.gender, supported: true });
  return true;
}

export async function loadCycleProfile(userId: string): Promise<CycleProfile> {
  const { data, error } = await supabase.from('profiles').select('gender').eq('user_id', userId).maybeSingle();
  if (error) return known.get(userId) ?? UNSUPPORTED;
  const next: CycleProfile = { gender: toGender(data?.gender), supported: true };
  known.set(userId, next);
  return next;
}

/** your own gender; `refreshKey` re-reads it (e.g. after the profile dialog closes) */
export function useCycleProfile(refreshKey?: unknown) {
  const { user } = useAuth();
  const uid = user?.id;
  const [profile, setProfile] = useState<CycleProfile | null>(() => (uid ? known.get(uid) ?? null : null));

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    void loadCycleProfile(uid).then(p => { if (!cancelled) setProfile(p); });
    return () => { cancelled = true; };
  }, [uid, refreshKey]);

  const save = useCallback(async (patch: { gender?: Gender }) => {
    if (!uid || !(await saveCycleProfile(uid, patch))) return false;
    setProfile(known.get(uid) ?? null);
    return true;
  }, [uid]);

  return { loading: !profile, ...(profile ?? UNSUPPORTED), save };
}
