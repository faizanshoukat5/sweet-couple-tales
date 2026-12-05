import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { closeChannels, refreshRealtimeToken, removeStaleChannels } from '@/lib/liveChannel';

/**
 * The ONE live connection a couple's chat uses (shared by the dashboard badge, the chat itself and the header dot):
 *
 *  - who is online: Supabase Presence on the couple's own channel, backed up by a small "I'm here" heartbeat on the same
 *    channel (so one signal failing does not make a partner who is online look offline)
 *  - typing: a broadcast on the same channel
 *  - "something new in the chat": the sender broadcasts it the moment a message is saved, so the other side hears
 *    about it instantly and WITHOUT any database setting; the database's own change feed is listened to as well (it only
 *    works once the `messages` table is added to Supabase's realtime publication), and, whatever happens, the chat is
 *    checked again every few seconds while the tab is visible and whenever you come back to it
 *  - the unread count: how many of your partner's messages you have not read yet
 *  - the days each of you saved a memory on (dates only), for the couple's streak
 *
 * The connection looks after itself: if the channel ends up CLOSED (the server closed it, e.g. when the login token ran out;
 * the library never re-joins a closed channel) or stays down for a while, a brand new channel is built with a fresh token.
 *
 * Several screens use it at once, so this lives outside React: each channel is opened once per couple (a second
 * `supabase.channel()` with the same name returns the SAME channel, and removing it from one screen would break the other).
 * `LivePresence` (components/LivePresence.tsx) keeps it open on every page while you are signed in, so your partner sees you
 * as online wherever you are in the app, not only on the dashboard.
 */

export type LiveStatus = 'connecting' | 'connected' | 'disconnected';

export interface ChatLiveState {
  unreadCount: number;
  partnerTyping: boolean;
  isOnline: boolean;
  status: LiveStatus;
  /** goes up every time the chat's messages changed (or may have): the open chat reloads when it does */
  tick: number;
  /** the days (YYYY-MM-DD) your partner saved a memory on, as they last told us (kept on this device between visits) */
  partnerDays: string[];
}

const NO_DAYS: string[] = [];
const EMPTY: ChatLiveState = { unreadCount: 0, partnerTyping: false, isOnline: false, status: 'connecting', tick: 0, partnerDays: NO_DAYS };
const POLL_MS = 6000;
/** React re-mounts effects (dev, fast navigation): keep the connection this long after the last screen lets go */
const STOP_GRACE_MS = 400;
/** how often each side says "I'm here", and how long such a message counts */
const BEAT_MS = 12000;
const BEAT_TTL_MS = 35000;
/** a partner who seems to have left is only shown as offline after this long, so a reconnect blip never flickers the dot */
const OFFLINE_GRACE_MS = 4000;
/** the connection has been down this long: stop waiting for the library's own retries and build a new channel */
const REOPEN_AFTER_MS = 15000;
const WATCH_MS = 5000;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const cleanDays = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((d): d is string => typeof d === 'string' && DAY.test(d)).sort().slice(-400) : NO_DAYS;
const sameDays = (a: string[], b: string[]) => a.length === b.length && a.every((d, i) => d === b[i]);
const daysKey = (me: string, partner: string) => `cc_partner_days_v1:${me}:${partner}`;
function loadDays(me: string, partner: string): string[] {
  try { const raw = localStorage.getItem(daysKey(me, partner)); return raw ? cleanDays(JSON.parse(raw)) : NO_DAYS; } catch { return NO_DAYS; }
}
function saveDays(me: string, partner: string, days: string[]) {
  try { localStorage.setItem(daysKey(me, partner), JSON.stringify(days)); } catch { /* private mode: it just is not remembered */ }
}

class ChatLive {
  state: ChatLiveState = EMPTY;
  readonly listeners = new Set<() => void>();
  private live: RealtimeChannel | null = null;
  private db: RealtimeChannel | null = null;
  private poll: number | undefined;
  private typingTimer: number | undefined;
  private beatTimer: number | undefined;
  private watchTimer: number | undefined;
  private expireTimer: number | undefined;
  private offlineTimer: number | undefined;
  private reopenTimer: number | undefined;
  private busy = false;
  private again = false;
  private stopped = false;
  private opening = false;
  private reopening = false;
  private reopenDelay = 1000;
  private lastReopen = 0;
  /** since when we have not been connected (the start counts) */
  private downSince = Date.now();
  /** the partner is in the channel's presence list */
  private partnerPresent = false;
  /** when we last heard the partner's heartbeat (0 = never, or they said goodbye) */
  private lastBeat = 0;
  /** what the newest few messages looked like at the last check, to notice a change */
  private signature: string | null = null;
  /** the days you saved a memory on, once the screen knows them (null = not known yet, so nothing is shared) */
  private myDays: string[] | null = null;

  constructor(readonly me: string, readonly partner: string) {
    this.state = { ...EMPTY, partnerDays: loadDays(me, partner) };
  }

  private set(patch: Partial<ChatLiveState>) {
    const keys = Object.keys(patch) as (keyof ChatLiveState)[];
    if (keys.every(k => this.state[k] === patch[k])) return;
    if (patch.status !== undefined && patch.status !== 'connected' && this.state.status === 'connected') this.downSince = Date.now();
    this.state = { ...this.state, ...patch };
    this.listeners.forEach(l => l());
  }

  /** online = in the presence list, or a heartbeat arrived recently. Going online is instant, going offline waits a moment. */
  private recompute() {
    const fresh = Date.now() - this.lastBeat < BEAT_TTL_MS;
    window.clearTimeout(this.offlineTimer);
    window.clearTimeout(this.expireTimer);
    if (this.partnerPresent || fresh) {
      this.set({ isOnline: true });
      // not in the presence list: re-check right when the last heartbeat stops counting
      if (!this.partnerPresent) this.expireTimer = window.setTimeout(() => this.recompute(), Math.max(50, this.lastBeat + BEAT_TTL_MS - Date.now() + 50));
    } else if (this.state.isOnline) {
      this.offlineTimer = window.setTimeout(() => this.set({ isOnline: false }), OFFLINE_GRACE_MS);
    }
  }

  async start() {
    // the safety net, and "I'm here"
    const look = () => { if (document.visibilityState === 'visible') void this.refresh(false); };
    // coming back to the tab (or the network): make sure the connection is up, say hello again and be in the presence list
    const wake = () => {
      look();
      if (document.visibilityState !== 'visible') return;
      if (this.state.status !== 'connected') {
        // not connected for a while and nothing is already being rebuilt: build a new connection now
        if (Date.now() - this.downSince > 3000 && Date.now() - this.lastReopen > 3000) void this.reopen();
        return;
      }
      this.beat(true);
      this.sendDays();
      void this.live?.track({ online_at: new Date().toISOString() }).catch(() => {});
    };
    const bye = () => { void this.live?.send({ type: 'broadcast', event: 'hb', payload: { from: this.me, bye: true } }).catch(() => {}); };
    // down for too long (the library's own retries are not always enough): build a new channel
    const watch = () => {
      if (this.state.status === 'connected' || this.reopening || this.reopenTimer !== undefined) return;
      if (Date.now() - this.downSince >= REOPEN_AFTER_MS) void this.reopen();
    };
    this.poll = window.setInterval(look, POLL_MS);
    this.beatTimer = window.setInterval(() => this.beat(), BEAT_MS);
    this.watchTimer = window.setInterval(watch, WATCH_MS);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', wake);
    window.addEventListener('online', wake);
    window.addEventListener('pagehide', bye);
    this.detach = () => {
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('focus', wake);
      window.removeEventListener('online', wake);
      window.removeEventListener('pagehide', bye);
    };

    await this.open();
    void this.refresh(false);
  }

  /** build the channels (the first time, and again whenever the connection has to be replaced) */
  private async open() {
    if (this.opening) return;
    this.opening = true;
    try {
      const key = [this.me, this.partner].sort().join('-');
      // a leftover channel of the same name (hot reload, quick remount) would swallow the listeners below: clear it first
      await removeStaleChannels([`chat-live-${key}`, `chat-db-${key}`]);
      if (this.stopped) return;

      const live = supabase.channel(`chat-live-${key}`, { config: { presence: { key: this.me } } });
      this.live = live;
      live
        .on('presence', { event: 'sync' }, () => {
          const present = (live.presenceState()[this.partner]?.length ?? 0) > 0;
          // they left on purpose: a heartbeat from a moment ago must not keep them looking online
          if (this.partnerPresent && !present) this.lastBeat = 0;
          this.partnerPresent = present;
          this.recompute();
        })
        .on('broadcast', { event: 'hb' }, ({ payload }) => {
          if (payload?.from !== this.partner) return;
          this.lastBeat = payload.bye ? 0 : Date.now();
          if (payload.hello) { this.beat(); this.sendDays(); } // they just arrived: answer straight away so they see us at once
          this.recompute();
        })
        .on('broadcast', { event: 'days' }, ({ payload }) => {
          if (payload?.from !== this.partner) return;
          const days = cleanDays(payload.days);
          if (sameDays(days, this.state.partnerDays)) return;
          saveDays(this.me, this.partner, days);
          this.set({ partnerDays: days });
        })
        .on('broadcast', { event: 'typing' }, ({ payload }) => {
          if (payload?.user_id !== this.partner) return;
          window.clearTimeout(this.typingTimer);
          this.set({ partnerTyping: !!payload.is_typing });
          if (payload.is_typing) this.typingTimer = window.setTimeout(() => this.set({ partnerTyping: false }), 3000);
        })
        .on('broadcast', { event: 'sync' }, ({ payload }) => {
          if (payload?.from === this.partner) void this.refresh(true);
        })
        .subscribe(async (status, err) => {
          // (an old channel that was replaced can still report: ignore it)
          if (this.stopped || this.live !== live) return;
          if (status === 'SUBSCRIBED') {
            this.reopenDelay = 1000;
            this.set({ status: 'connected' });
            this.beat(true);
            this.sendDays();
            try { await live.track({ online_at: new Date().toISOString() }); } catch { /* the heartbeat still tells them we are here */ }
            void this.refresh(false);
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            // our own connection dropped: we cannot hear the partner for now
            this.partnerPresent = false;
            this.set({ status: 'disconnected' });
            this.recompute();
            console.warn(`[live] chat channel ${status}`, err ?? '');
            // the library retries errors and time-outs by itself, but never re-joins a CLOSED channel: build a new one
            if (status === 'CLOSED') this.scheduleReopen();
          } else {
            this.set({ status: 'connecting' });
          }
        });

      // The database's change feed: instant when `messages` is in the realtime publication, silent otherwise. On its own
      // channel so a problem here can never take the channel above (typing, online, pings) down with it.
      const db = supabase.channel(`chat-db-${key}`);
      this.db = db;
      db
        .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `receiver_id=eq.${this.me}` }, () => void this.refresh(true))
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `sender_id=eq.${this.me}` }, () => void this.refresh(true))
        .subscribe();
    } finally {
      this.opening = false;
    }
  }

  /** replace the connection: close what is left of the old channels, get a fresh token, build new channels */
  private async reopen() {
    if (this.stopped || this.reopening) return;
    this.reopening = true;
    this.lastReopen = Date.now();
    this.downSince = Date.now();
    try {
      const old = [this.live, this.db];
      this.live = null; // (so the old channels' last words are ignored)
      this.db = null;
      await closeChannels(old);
      if (this.stopped) return;
      await refreshRealtimeToken();
      if (this.stopped) return;
      this.set({ status: 'connecting' });
      await this.open();
    } finally {
      this.reopening = false;
    }
  }

  private scheduleReopen() {
    if (this.stopped || this.reopening || this.reopenTimer !== undefined) return;
    const delay = this.reopenDelay;
    this.reopenDelay = Math.min(this.reopenDelay * 2, 30000);
    this.reopenTimer = window.setTimeout(() => { this.reopenTimer = undefined; void this.reopen(); }, delay);
  }

  private detach: () => void = () => {};

  stop() {
    this.stopped = true;
    window.clearInterval(this.poll);
    window.clearInterval(this.beatTimer);
    window.clearInterval(this.watchTimer);
    window.clearTimeout(this.typingTimer);
    window.clearTimeout(this.expireTimer);
    window.clearTimeout(this.offlineTimer);
    window.clearTimeout(this.reopenTimer);
    this.detach();
    if (this.live) void supabase.removeChannel(this.live);
    if (this.db) void supabase.removeChannel(this.db);
    this.live = null;
    this.db = null;
  }

  /**
   * Count what is unread and look at the newest messages. `force` = something is known to have changed; otherwise the
   * chat only reloads (tick) if the newest messages are different from last time.
   */
  async refresh(force: boolean) {
    if (this.stopped) return;
    if (this.busy) { this.again = this.again || force; return; }
    this.busy = true;
    try {
      const conversation = `and(sender_id.eq.${this.me},receiver_id.eq.${this.partner}),and(sender_id.eq.${this.partner},receiver_id.eq.${this.me})`;
      const [unread, recent] = await Promise.all([
        supabase.from('messages').select('id', { count: 'exact', head: true }).eq('sender_id', this.partner).eq('receiver_id', this.me).eq('is_read', false),
        supabase.from('messages').select('id, is_read').or(conversation).order('timestamp', { ascending: false }).limit(5),
      ]);
      if (this.stopped) return;
      const patch: Partial<ChatLiveState> = {};
      if (!unread.error && unread.count !== null) patch.unreadCount = unread.count;
      if (!recent.error && recent.data) {
        const signature = recent.data.map(r => `${r.id}:${r.is_read ? 1 : 0}`).join('|');
        // the first look only learns what is there; it is not a change
        if (force || (this.signature !== null && signature !== this.signature)) patch.tick = this.state.tick + 1;
        this.signature = signature;
      } else if (force) {
        patch.tick = this.state.tick + 1;
      }
      this.set(patch);
    } finally {
      this.busy = false;
      if (this.again) { this.again = false; void this.refresh(true); }
    }
  }

  sendTyping(typing: boolean) {
    if (this.state.status !== 'connected') return;
    void this.live?.send({ type: 'broadcast', event: 'typing', payload: { user_id: this.me, is_typing: typing } }).catch(() => {});
  }

  /** "I'm here" (hello = I just arrived, please answer) */
  private beat(hello = false) {
    if (this.state.status !== 'connected') return;
    void this.live?.send({ type: 'broadcast', event: 'hb', payload: { from: this.me, hello } }).catch(() => {});
  }

  /** tell the other side the chat just changed (a message was sent, or read), so it updates straight away */
  notify() {
    void this.live?.send({ type: 'broadcast', event: 'sync', payload: { from: this.me } }).catch(() => {});
  }

  /** the days you saved a memory on: told to your partner now and whenever they arrive (dates only, never the memories) */
  shareDays(days: string[]) {
    const next = cleanDays(days);
    if (this.myDays && sameDays(this.myDays, next)) return;
    this.myDays = next;
    this.sendDays();
  }

  private sendDays() {
    if (this.myDays === null || this.state.status !== 'connected') return;
    void this.live?.send({ type: 'broadcast', event: 'days', payload: { from: this.me, days: this.myDays } }).catch(() => {});
  }
}

const registry = new Map<string, { live: ChatLive; refs: number; stopTimer?: number }>();

function acquire(me: string, partner: string, onChange: () => void): () => void {
  const key = `${me}:${partner}`;
  let entry = registry.get(key);
  if (!entry) {
    entry = { live: new ChatLive(me, partner), refs: 0 };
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

/** the live state of the couple's chat, plus the few things a screen can tell it */
export function useChatLive(userId: string | undefined | null, partnerId: string | undefined | null) {
  const key = userId && partnerId ? `${userId}:${partnerId}` : null;
  const subscribe = useCallback((onChange: () => void) => (userId && partnerId ? acquire(userId, partnerId, onChange) : () => {}), [userId, partnerId]);
  const getSnapshot = useCallback(() => (key ? registry.get(key)?.live.state ?? EMPTY : EMPTY), [key]);
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const actions = useMemo(() => ({
    sendTyping: (typing: boolean) => { if (key) registry.get(key)?.live.sendTyping(typing); },
    notify: () => { if (key) registry.get(key)?.live.notify(); },
    refresh: () => { if (key) void registry.get(key)?.live.refresh(true); },
    shareDays: (days: string[]) => { if (key) registry.get(key)?.live.shareDays(days); },
  }), [key]);
  return { ...state, ...actions };
}
