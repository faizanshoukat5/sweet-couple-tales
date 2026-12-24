import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/hooks/use-toast';

/**
 * The everyday check-in of the cycle tracker: how you feel, your symptoms and an optional note, one entry per day.
 * Lives in public.cycle_checkins (supabase/migrations/20261218120000_cycle_checkins.sql). Until that table exists in the
 * project, entries are kept on this device, and they move to the table by themselves the first time it is there.
 */
export interface Checkin {
  log_date: string; // YYYY-MM-DD, the day in the person's own time
  mood: string | null;
  symptoms: string[];
  notes: string | null;
}

export interface CheckinInput { mood: string; symptoms: string[]; notes: string }

const TABLE = 'cycle_checkins';
const COLUMNS = 'log_date, mood, symptoms, notes';
const HOW_MANY = 400;
const db = supabase as unknown as { from: (t: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

const isMissingTable = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === 'PGRST205' || e.code === '42P01' || /does not exist|schema cache|could not find the table/i.test(e.message ?? ''));

const localKey = (uid: string) => `cc_checkins_v1:${uid}`;
function readLocal(uid: string): Record<string, Checkin> {
  try {
    const raw = JSON.parse(localStorage.getItem(localKey(uid)) || '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch { return {}; }
}
function writeLocal(uid: string, all: Record<string, Checkin>) {
  try {
    if (Object.keys(all).length) localStorage.setItem(localKey(uid), JSON.stringify(all));
    else localStorage.removeItem(localKey(uid));
  } catch { /* storage full or blocked: the entry still shows for this visit */ }
}

const clean = (c: Partial<Checkin> & { log_date: string }): Checkin => ({
  log_date: String(c.log_date).slice(0, 10),
  mood: c.mood || null,
  symptoms: Array.isArray(c.symptoms) ? c.symptoms : [],
  notes: c.notes || null,
});

export function useCheckins() {
  const { user } = useAuth();
  const uid = user?.id;
  const [byDate, setByDate] = useState<Record<string, Checkin>>({});
  const [loading, setLoading] = useState(true);
  /** 'cloud' = the table; 'device' = the table is not installed yet, so entries stay on this device */
  const mode = useRef<'cloud' | 'device'>('cloud');

  const load = useCallback(async () => {
    if (!uid) { setLoading(false); return; }
    const { data, error } = await db.from(TABLE).select(COLUMNS).eq('user_id', uid).order('log_date', { ascending: false }).limit(HOW_MANY);
    if (error) {
      if (isMissingTable(error)) { mode.current = 'device'; setByDate(readLocal(uid)); }
      else console.error('Error fetching check-ins:', error);
      setLoading(false);
      return;
    }
    mode.current = 'cloud';
    const remote: Record<string, Checkin> = {};
    (data as Checkin[]).forEach(r => { const c = clean(r); remote[c.log_date] = c; });

    // days written on this device while the table was missing: send the ones the table does not have yet, then forget them
    const local = readLocal(uid);
    const extra = Object.values(local).filter(c => !remote[c.log_date]);
    let moved = true;
    if (extra.length) {
      const { error: e2 } = await db.from(TABLE).upsert(
        extra.map(c => ({ user_id: uid, ...clean(c), updated_at: new Date().toISOString() })),
        { onConflict: 'user_id,log_date' },
      );
      moved = !e2;
      extra.forEach(c => { remote[c.log_date] = clean(c); });
    }
    if (moved) writeLocal(uid, {}); // otherwise keep them here and try again next time
    setByDate(remote);
    setLoading(false);
  }, [uid]);

  useEffect(() => { load(); }, [load]);

  // saves go one after another: sent side by side on a slow network, an older tap could land last and win
  const line = useRef<Promise<unknown>>(Promise.resolve());

  /** save one day (an empty day is removed); resolves true when it is stored */
  const save = useCallback(async (date: string, input: CheckinInput): Promise<boolean> => {
    if (!uid) return false;
    const entry = clean({ log_date: date, mood: input.mood, symptoms: input.symptoms, notes: input.notes.trim() });
    const empty = !entry.mood && entry.symptoms.length === 0 && !entry.notes;
    setByDate(prev => {
      const next = { ...prev };
      if (empty) delete next[date]; else next[date] = entry;
      return next;
    });

    const toDevice = () => {
      const all = readLocal(uid);
      if (empty) delete all[date]; else all[date] = entry;
      writeLocal(uid, all);
      return true;
    };
    if (mode.current === 'device') return toDevice();

    const write = line.current.then(() => (empty
      ? db.from(TABLE).delete().eq('user_id', uid).eq('log_date', date)
      : db.from(TABLE).upsert({ user_id: uid, ...entry, updated_at: new Date().toISOString() }, { onConflict: 'user_id,log_date' })));
    line.current = write.catch(() => undefined);
    const { error } = await write;
    if (!error) return true;
    if (isMissingTable(error)) { mode.current = 'device'; return toDevice(); }
    console.error('Error saving check-in:', error);
    toast({ title: 'Could not save your check-in', description: 'Please try again.', variant: 'destructive' });
    load();
    return false;
  }, [uid, load]);

  return { byDate, loading, save };
}
