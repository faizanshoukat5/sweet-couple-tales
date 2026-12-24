import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import type { Memory } from './useMemories';

const NONE: Memory[] = [];

/**
 * The memories your partner shares with you, to look at only (the database hands them out through partner_memories).
 * Looked up again when you come back to the app. `name` is null when there is no linked partner.
 */
export function usePartnerMemories() {
  const { user } = useAuth();
  const uid = user?.id;
  const [state, setState] = useState<{ name: string | null; memories: Memory[]; loading: boolean }>({ name: null, memories: NONE, loading: true });

  const load = useCallback(async () => {
    if (!uid) return;
    const { data, error } = await supabase.rpc('partner_memories');
    if (error) { console.warn('Could not load your partner\'s memories:', error.message); setState(s => ({ ...s, loading: false })); return; }
    const found = data as unknown as { name: string | null; memories: Memory[] } | null;
    setState(found && Array.isArray(found.memories)
      ? { loading: false, name: found.name || 'your partner', memories: found.memories.map(m => ({ ...m, photos: m.photos ?? [], tags: m.tags ?? [] })) }
      : { loading: false, name: null, memories: NONE });
  }, [uid]);

  useEffect(() => {
    void load();
    const back = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [load]);

  return state;
}
