import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { closeChannels, refreshRealtimeToken, removeStaleChannels } from '@/lib/liveChannel';

/**
 * Today's moods of the two partners, kept up to date by itself: when your partner picks a mood it shows up here within a
 * moment, without a refresh.
 *
 *  - the person who picks a mood broadcasts "my mood changed" the moment it is saved (works without any database setting)
 *  - the database's own change feed is listened to as well (only fires once `moods` is in Supabase's realtime publication)
 *  - whatever happens, the moods are checked again every few seconds while the tab is visible and when you come back to it
 *
 * Several screens (the dashboard card, the mood page) use it at once, so it lives outside React: one connection per couple
 * (a second `supabase.channel()` with the same name returns the SAME channel, and removing it from one screen would break
 * the other).
 */

export interface MoodLiveState {
  /** the first look at the database is done */
  loaded: boolean;
  /** your mood today (a value like 'happy'), or null */
  mine: string | null;
  /** your partner's mood today, or null when they have not checked in */
  theirs: string | null;
}

const EMPTY: MoodLiveState = { loaded: false, mine: null, theirs: null };
const POLL_MS = 6000;
/** React re-mounts effects (dev, fast navigation): keep the connection this long after the last screen lets go */
const STOP_GRACE_MS = 400;
/** the live channel has been down this long: build a new one */
const REOPEN_AFTER_MS = 15000;

/** the day a mood belongs to: the same UTC day key the mood pages have always used */
const dayKey = () => new Date().toISOString().slice(0, 10);

class MoodLive {
  state: MoodLiveState = EMPTY;
  readonly listeners = new Set<() => void>();
  private live: RealtimeChannel | null = null;
  private db: RealtimeChannel | null = null;
  private poll: number | undefined;
  private busy = false;
  private again = false;
  private stopped = false;
  /** goes up when you pick a mood, so a look that started BEFORE your pick cannot put the old mood back */
  private epoch = 0;
  private opening = false;
  private reopening = false;
  /** our live channel is joined; and since when it is not (the start counts) */
  private up = false;
  private downSince = Date.now();
  private detach: () => void = () => {};

  constructor(readonly me: string, readonly partner: string | null) {}

  private set(patch: Partial<MoodLiveState>) {
    const keys = Object.keys(patch) as (keyof MoodLiveState)[];
    if (keys.every(k => this.state[k] === patch[k])) return;
    this.state = { ...this.state, ...patch };
    this.listeners.forEach(l => l());
  }

  async start() {
    void this.refresh();
    if (!this.partner) return; // nobody to hear from: one look is enough

    // the safety net (also: a connection that has been down for a while is replaced)
    const look = () => {
      if (document.visibilityState !== 'visible') return;
      void this.refresh();
      if (!this.up && Date.now() - this.downSince > REOPEN_AFTER_MS) void this.reopen();
    };
    this.poll = window.setInterval(look, POLL_MS);
    document.addEventListener('visibilitychange', look);
    window.addEventListener('focus', look);
    this.detach = () => {
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('focus', look);
    };

    await this.open();
  }

  /** build the channels (the first time, and again when the connection has to be replaced) */
  private async open() {
    if (this.opening || !this.partner) return;
    this.opening = true;
    try {
      const key = [this.me, this.partner].sort().join('-');
      // a leftover channel of the same name (hot reload, quick remount) would swallow the listeners below: clear it first
      await removeStaleChannels([`mood-live-${key}`, `mood-db-${key}`]);
      if (this.stopped) return;

      const live = supabase.channel(`mood-live-${key}`);
      this.live = live;
      live
        .on('broadcast', { event: 'mood' }, ({ payload }) => {
          if (payload?.from === this.partner) void this.refresh();
        })
        .subscribe(status => {
          if (this.stopped || this.live !== live) return; // (an old channel that was replaced can still report)
          if (status === 'SUBSCRIBED') {
            this.up = true;
            // (re)connected: anything could have happened while we were away
            void this.refresh();
          } else {
            if (this.up) this.downSince = Date.now();
            this.up = false;
            // the library retries errors by itself but never re-joins a CLOSED channel: build a new one
            if (status === 'CLOSED') window.setTimeout(() => void this.reopen(), 2000);
          }
        });

      // The database's change feed: instant when `moods` is in the realtime publication, silent otherwise. On its own channel
      // so a problem here can never take the pings above down with it.
      const db = supabase.channel(`mood-db-${key}`);
      this.db = db;
      db.on('postgres_changes', { event: '*', schema: 'public', table: 'moods', filter: `user_id=eq.${this.partner}` }, () => void this.refresh()).subscribe();
    } finally {
      this.opening = false;
    }
  }

  private async reopen() {
    if (this.stopped || this.reopening) return;
    this.reopening = true;
    this.downSince = Date.now();
    try {
      const old = [this.live, this.db];
      this.live = null;
      this.db = null;
      await closeChannels(old);
      if (this.stopped) return;
      await refreshRealtimeToken();
      if (this.stopped) return;
      await this.open();
    } finally {
      this.reopening = false;
    }
  }

  stop() {
    this.stopped = true;
    window.clearInterval(this.poll);
    this.detach();
    if (this.live) void supabase.removeChannel(this.live);
    if (this.db) void supabase.removeChannel(this.db);
    this.live = null;
    this.db = null;
  }

  async refresh() {
    if (this.stopped) return;
    if (this.busy) { this.again = true; return; }
    this.busy = true;
    const epoch = this.epoch;
    try {
      const ids = this.partner ? [this.me, this.partner] : [this.me];
      const { data, error } = await (supabase as any)
        .from('moods')
        .select('user_id, mood')
        .in('user_id', ids)
        .eq('date', dayKey());
      if (this.stopped) return;
      if (error || !data) { this.set({ loaded: true }); return; }
      const rows = data as { user_id: string; mood: string }[];
      const patch: Partial<MoodLiveState> = { loaded: true, theirs: this.partner ? rows.find(r => r.user_id === this.partner)?.mood ?? null : null };
      if (epoch === this.epoch) patch.mine = rows.find(r => r.user_id === this.me)?.mood ?? null;
      this.set(patch);
    } finally {
      this.busy = false;
      if (this.again) { this.again = false; void this.refresh(); }
    }
  }

  /** show your own pick straight away (before it is saved) */
  setMine(mood: string | null) {
    this.epoch += 1;
    this.set({ mine: mood });
  }

  /** tell your partner's screen your mood was just saved, so it updates straight away */
  notify() {
    void this.live?.send({ type: 'broadcast', event: 'mood', payload: { from: this.me } }).catch(() => {});
  }
}

const registry = new Map<string, { live: MoodLive; refs: number; stopTimer?: number }>();

function acquire(me: string, partner: string | null, onChange: () => void): () => void {
  const key = `${me}:${partner ?? ''}`;
  let entry = registry.get(key);
  if (!entry) {
    entry = { live: new MoodLive(me, partner), refs: 0 };
    registry.set(key, entry);
    void entry.live.start();
  }
  window.clearTimeout(entry.stopTimer);
  entry.refs += 1;
  entry.live.listeners.add(onChange);
  const e = entry;
  return () => {
    e.live.listeners.delete(onChange);
    e.refs -= 1;
    if (e.refs === 0) {
      e.stopTimer = window.setTimeout(() => {
        if (e.refs === 0 && registry.get(key) === e) { e.live.stop(); registry.delete(key); }
      }, STOP_GRACE_MS);
    }
  };
}

/** today's moods of you and your partner, always up to date, plus the few things a screen can tell it */
export function useMoodLive(userId: string | undefined | null, partnerId: string | undefined | null) {
  const partner = partnerId || null;
  const key = userId ? `${userId}:${partner ?? ''}` : null;
  const subscribe = useCallback((onChange: () => void) => (userId ? acquire(userId, partner, onChange) : () => {}), [userId, partner]);
  const getSnapshot = useCallback(() => (key ? registry.get(key)?.live.state ?? EMPTY : EMPTY), [key]);
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const actions = useMemo(() => ({
    setMine: (mood: string | null) => { if (key) registry.get(key)?.live.setMine(mood); },
    notify: () => { if (key) registry.get(key)?.live.notify(); },
    refresh: () => { if (key) void registry.get(key)?.live.refresh(); },
  }), [key]);
  return { ...state, ...actions };
}
