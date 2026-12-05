import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

const POLL_MS = 20000;

/**
 * The days (YYYY-MM-DD) on which you or your partner saved a memory, from the database function `couple_memory_days()`
 * (supabase/migrations/20261204000000_couple_memory_days.sql). It only returns dates, so it can show your partner's days
 * without opening their memories. Kept fresh while the tab is visible. Without the function (not installed yet) this is just
 * an empty list and the streak counts what this login can see on its own.
 */
export function useCoupleMemoryDays(userId: string | undefined, partnerId: string | null): string[] {
  const [days, setDays] = useState<string[]>([]);

  useEffect(() => {
    setDays([]);
    if (!userId || !partnerId) return;
    let cancelled = false;
    let missing = false;

    const load = async () => {
      if (missing || document.visibilityState !== 'visible') return;
      const { data, error } = await (supabase as any).rpc('couple_memory_days');
      if (cancelled) return;
      if (error) {
        // the function is not installed (yet): stop asking
        if (error.code === 'PGRST202' || error.code === '42883' || /could not find the function/i.test(error.message ?? '')) missing = true;
        return;
      }
      const next = ((data ?? []) as { day: string }[]).map(r => r.day).filter(Boolean).sort();
      // only a real change re-renders (the same list comes back most of the time)
      setDays(prev => (prev.length === next.length && prev.every((d, i) => d === next[i]) ? prev : next));
    };

    void load();
    const timer = window.setInterval(() => void load(), POLL_MS);
    const wake = () => void load();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', wake);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('focus', wake);
    };
  }, [userId, partnerId]);

  return days;
}
