import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/hooks/use-toast';
import { overlappingPeriod, parseLocalDate, predict, type CyclePrediction } from '@/lib/cyclePhases';
import { useTodayKey } from './useToday';

/** one row of public.period_cycles (same table and columns the original Cycle Tracker card uses) */
export interface CycleLog {
  id: string;
  cycle_start_date: string;
  cycle_length: number;
  period_length: number;
  mood: string | null;
  symptoms: string[] | null;
  notes: string | null;
}

export interface NewCycleLog {
  cycle_start_date: string;
  cycle_length: number;
  period_length: number;
  mood?: string;
  symptoms?: string[];
  notes?: string;
}

/** how many logs feed the averages (the original card used the 6 most recent) */
export const AVERAGE_OVER = 6;

export function useCycles() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<CycleLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  // set the moment a save starts: a second tap arrives before the button has had a chance to look disabled
  const adding = useRef(false);

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    const { data, error } = await supabase
      .from('period_cycles')
      .select('id, cycle_start_date, cycle_length, period_length, mood, symptoms, notes')
      .eq('user_id', user.id)
      .order('cycle_start_date', { ascending: false })
      .limit(24);
    if (error) console.error('Error fetching cycles:', error);
    else setLogs((data as CycleLog[]) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  /** predictions use the most recent logs only; `logs` is newest first. They are worked out for today's date, which moves on by itself after midnight (so the ring resets when a new cycle begins). */
  const todayKey = useTodayKey();
  const prediction: CyclePrediction | null = useMemo(() => predict(logs.slice(0, AVERAGE_OVER), parseLocalDate(todayKey)), [logs, todayKey]);

  const addLog = useCallback(async (input: NewCycleLog): Promise<boolean> => {
    if (!user || adding.current) return false;
    if (logs.some(l => l.cycle_start_date === input.cycle_start_date)) {
      toast({ title: 'Already logged', description: 'You have already logged a period starting on that day.', variant: 'destructive' });
      return false;
    }
    const clash = overlappingPeriod(logs, input.cycle_start_date, input.period_length);
    if (clash) {
      toast({
        title: 'These periods would overlap',
        description: `You logged one starting ${format(parseLocalDate(clash.cycle_start_date), 'd MMMM')}. If that date was wrong, delete it in History first.`,
        variant: 'destructive',
      });
      return false;
    }
    adding.current = true;
    setSaving(true);
    try {
      const { error } = await supabase.from('period_cycles').insert([{
        user_id: user.id,
        cycle_start_date: input.cycle_start_date,
        cycle_length: input.cycle_length,
        period_length: input.period_length,
        mood: input.mood || null,
        symptoms: input.symptoms ?? [],
        notes: input.notes?.trim() || null,
      }]);
      if (error) throw error;
      toast({ title: 'Period logged', description: 'Your predictions are updated.' });
      await load();
      return true;
    } catch (err) {
      console.error('Error adding cycle:', err);
      toast({ title: 'Could not save', description: 'Please try again.', variant: 'destructive' });
      return false;
    } finally {
      adding.current = false;
      setSaving(false);
    }
  }, [user, logs, load]);

  const deleteLog = useCallback(async (id: string): Promise<boolean> => {
    const { error } = await supabase.from('period_cycles').delete().eq('id', id);
    if (error) {
      console.error('Error deleting cycle:', error);
      toast({ title: 'Could not delete', description: 'Please try again.', variant: 'destructive' });
      return false;
    }
    setLogs(prev => prev.filter(l => l.id !== id));
    toast({ title: 'Entry deleted' });
    return true;
  }, []);

  return { logs, loading, saving, prediction, addLog, deleteLog, reload: load, todayKey };
}
