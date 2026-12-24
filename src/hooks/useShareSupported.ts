import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

let answer: Promise<boolean> | null = null;

/** True once the database has memories.shared, so the switch is only shown when it can be saved. Asked once per visit. */
export function useShareSupported() {
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    let cancelled = false;
    answer ??= Promise.resolve(supabase.from('memories').select('shared').limit(1)).then(({ error }) => {
      if (error) answer = null; // not there yet, or offline: ask again next time
      return !error;
    });
    void answer.then(ok => { if (!cancelled) setSupported(ok); });
    return () => { cancelled = true; };
  }, []);
  return supported;
}
