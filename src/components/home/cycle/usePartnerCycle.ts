import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { parseLocalDate, predict } from '@/lib/cyclePhases';
import { toGender, type Gender } from '@/lib/cycleRole';
import { useTodayKey } from '../useToday';
import { AVERAGE_OVER, type CycleLog } from '../useCycles';
import type { Checkin } from '../useCheckins';

export interface PartnerCycle {
  name: string | null;
  gender: Gender | null;
  logs: CycleLog[]; // newest first
  checkins: Checkin[];
}

/**
 * Your partner's whole tracker, read only, from the `partner_cycle` database function (the tables themselves stay private).
 * Read again whenever you come back to the app. `data` is null without a linked partner.
 */
export function usePartnerCycle() {
  const [data, setData] = useState<PartnerCycle | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const todayKey = useTodayKey();

  const load = useCallback(async () => {
    const { data: row, error } = await supabase.rpc('partner_cycle', { p_today: todayKey });
    if (error) {
      console.warn('Partner cycle is not available:', error.message);
      setFailed(true);
    } else {
      const r = row as unknown as Partial<PartnerCycle> | null;
      setFailed(false);
      setData(r ? {
        name: r.name ?? null,
        gender: toGender(r.gender),
        logs: Array.isArray(r.logs) ? r.logs : [],
        checkins: Array.isArray(r.checkins) ? r.checkins : [],
      } : null);
    }
    setLoading(false);
  }, [todayKey]);

  useEffect(() => {
    void load();
    const again = () => { if (document.visibilityState === 'visible') void load(); };
    window.addEventListener('focus', again);
    document.addEventListener('visibilitychange', again);
    return () => {
      window.removeEventListener('focus', again);
      document.removeEventListener('visibilitychange', again);
    };
  }, [load]);

  const prediction = useMemo(
    () => (data?.logs.length ? predict(data.logs.slice(0, AVERAGE_OVER), parseLocalDate(todayKey)) : null),
    [data, todayKey]
  );
  const byDate = useMemo(() => {
    const out: Record<string, Checkin> = {};
    for (const c of data?.checkins ?? []) {
      const key = c.log_date.slice(0, 10);
      out[key] = { log_date: key, mood: c.mood ?? null, symptoms: c.symptoms ?? [], notes: c.notes ?? null };
    }
    return out;
  }, [data]);

  return { data, loading, failed, prediction, byDate, todayKey };
}
