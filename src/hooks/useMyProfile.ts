import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

export interface MyProfile {
  avatar_url?: string | null;
  avatar_emoji?: string | null;
  display_name?: string | null;
}

/**
 * Your own name and picture, for the parts of the app outside the dashboard (the top bar). Read again when you move to another
 * page (`refresh`) and when the profile changes. Null until the first answer.
 */
export function useMyProfile(refresh: string) {
  const { user } = useAuth();
  const uid = user?.id;
  const [state, setState] = useState<{ uid: string; profile: MyProfile } | null>(null);
  const [changes, setChanges] = useState(0);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    void supabase.from('profiles').select('avatar_url, avatar_emoji, display_name').eq('user_id', uid).maybeSingle()
      .then(({ data, error }) => { if (!cancelled && !error) setState({ uid, profile: (data ?? {}) as MyProfile }); });
    return () => { cancelled = true; };
  }, [uid, refresh, changes]);

  useEffect(() => {
    if (!uid) return;
    const channel = supabase
      .channel(`my-profile-${uid}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `user_id=eq.${uid}` }, () => setChanges(n => n + 1))
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [uid]);

  // never show the last account's picture after switching accounts
  return state && state.uid === uid ? state.profile : null;
}
