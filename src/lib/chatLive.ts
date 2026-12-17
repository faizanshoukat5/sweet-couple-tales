import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { closeChannels, refreshRealtimeToken, removeStaleChannels } from '@/lib/liveChannel';
import { NO_MARKS, newestMoment, parseMarks, raiseMarks, serializeMarks, type ReceiptMarks } from '@/lib/messageStatus';
import { latestMoment, momentOf } from '@/lib/lastSeen';

/**
 * The ONE live connection a couple's chat uses (shared by the dashboard badge, the chat itself and the header dot):
 *
 *  - who is online: Supabase Presence on the couple's own channel, backed up by a small "I'm here" heartbeat on the same
 *    channel (so one signal failing does not make a partner who is online look offline). Going online is instant (the
 *    presence join); going offline is instant when they leave on purpose (tab closed, or a phone app put in the background:
 *    they say goodbye first) and otherwise a few seconds after their heartbeat stops (a lost connection never says goodbye)
 *  - last seen: the moment we saw them leave, kept on this device; plus what the database knows (the newest message they
 *    sent, the newest of your messages they read, and, once `supabase/migrations/20261217000000_last_seen.sql` is run, the
 *    moment their own app last reported in, taken from the SERVER's clock so a wrong phone clock cannot skew it)
 *  - typing: a broadcast on the same channel
 *  - "something new in the chat": the sender broadcasts it the moment a message is saved, so the other side hears
 *    about it instantly and WITHOUT any database setting; the database's own change feed is listened to as well (it only
 *    works once the `messages` table is added to Supabase's realtime publication), and, whatever happens, the chat is
 *    checked again every few seconds while the tab is visible and whenever you come back to it
 *  - the unread count: how many of your partner's messages you have not read yet
 *  - the ticks under your own messages: your partner's app answers "I have everything up to <moment>" (`ack`, delivered) and
 *    "I have read everything up to <moment>" (`read`) the instant that is true, so the ticks change live without waiting for
 *    the next database check (the database's `is_read` / `read_at` is still the record after a reload, see lib/messageStatus.ts)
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

export interface ChatLiveState extends ReceiptMarks {
  unreadCount: number;
  partnerTyping: boolean;
  isOnline: boolean;
  status: LiveStatus;
  /** goes up every time the chat's messages changed (or may have): the open chat reloads when it does */
  tick: number;
  /** the days (YYYY-MM-DD) your partner saved a memory on, as they last told us (kept on this device between visits) */
  partnerDays: string[];
  /** when your partner was last seen (milliseconds since 1970, on THIS device's clock); null = never seen / not known */
  partnerLastSeen: number | null;
  // (deliveredUpTo / readUpTo, from ReceiptMarks: how far your partner's app has your messages / has read them)
}

const NO_DAYS: string[] = [];
const EMPTY: ChatLiveState = { unreadCount: 0, partnerTyping: false, isOnline: false, status: 'connecting', tick: 0, partnerDays: NO_DAYS, partnerLastSeen: null, ...NO_MARKS };
const POLL_MS = 6000;
/** React re-mounts effects (dev, fast navigation): keep the connection this long after the last screen lets go */
const STOP_GRACE_MS = 400;
/** how often each side says "I'm here", and how long such a message counts (a lost connection is noticed within this) */
const BEAT_MS = 6000;
const BEAT_TTL_MS = 16000;
/** a partner who seems to have left is only shown as offline after this long, so a reconnect blip never flickers the dot */
const OFFLINE_GRACE_MS = 2500;
/** ...and after a deliberate goodbye (tab closed, phone app left) there is nothing to wait for */
const BYE_GRACE_MS = 600;
/** after joining, wait this long for a sign of the partner before accepting "nobody is here" and saying "connected" (never claim Offline before it) */
const SETTLE_MS = 1800;
/** while you are here, your own "last seen" is saved this often (so a connection that just dies still leaves a recent time) */
const SEEN_WRITE_MS = 45000;
/** while your partner is offline, the "last seen" is re-checked this often */
const EVIDENCE_MS = 60000;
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

// when your partner was last seen, kept between visits (the moment THIS device saw them leave)
const seenKey = (me: string, partner: string) => `cc_last_seen_v1:${me}:${partner}`;
function loadSeen(me: string, partner: string): number | null {
  try { const n = Number(localStorage.getItem(seenKey(me, partner))); return Number.isFinite(n) && n > 0 ? n : null; } catch { return null; }
}
function saveSeen(me: string, partner: string, at: number) {
  try { localStorage.setItem(seenKey(me, partner), String(Math.round(at))); } catch { /* private mode: it just is not remembered */ }
}

/** the server functions behind "last seen" are not installed (yet): stop asking for the rest of this visit */
let lastSeenFunctions: 'unknown' | 'missing' = 'unknown';
const isMissing = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === 'PGRST202' || e.code === '42883' || e.code === '42P01' || /could not find the function|does not exist/i.test(e.message ?? ''));

/** phones and tablets freeze a page the moment you leave the app, so they say goodbye then; on a computer an open tab keeps running, so it still counts as online */
function detectPhone(): boolean {
  try { return navigator.maxTouchPoints > 0 && window.matchMedia('(pointer: coarse)').matches; } catch { return false; }
}

// how far your partner's app has your messages / has read them, kept between visits so a reload does not take ticks away
const marksKey = (me: string, partner: string) => `cc_chat_marks_v1:${me}:${partner}`;
function loadMarks(me: string, partner: string): ReceiptMarks {
  try { const raw = localStorage.getItem(marksKey(me, partner)); return raw ? parseMarks(JSON.parse(raw)) : NO_MARKS; } catch { return NO_MARKS; }
}
function saveMarks(me: string, partner: string, marks: ReceiptMarks) {
  try { localStorage.setItem(marksKey(me, partner), JSON.stringify(serializeMarks(marks))); } catch { /* private mode: it just is not remembered */ }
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
  /** when the pending "now offline" fires (0 = none pending): a later, slower re-check must not push a quick goodbye back */
  private offlineDue = 0;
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
  /** the newest message moment this device has seen in the conversation, and how much of that the partner was told */
  private newestSeen = 0;
  private told = 0;
  private settleTimer: number | undefined;
  private seenTimer: number | undefined;
  private evidenceTimer: number | undefined;
  private recheckTimer: number | undefined;
  /** our own channel is joined, and the first "who is here" answer has come (or SETTLE_MS passed) */
  private joined = false;
  private synced = false;
  /** we said goodbye (a phone's app was left) and have not come back yet: nothing is sent until we do */
  private away = false;
  /** a heartbeat from the partner has been heard on this connection: from then on presence alone is not trusted (see recompute) */
  private beatSeen = false;
  /** when the partner was lost, for "last seen" (0 = they are not lost) */
  private lostAt = 0;
  private evidenceBusy = false;
  private touching = false;
  private lastTouch = 0;
  /** phones say goodbye when the app is left; set to false to make every open tab count as online, hidden or not */
  leaveWhenHidden = detectPhone();

  constructor(readonly me: string, readonly partner: string) {
    this.state = { ...EMPTY, partnerDays: loadDays(me, partner), partnerLastSeen: loadSeen(me, partner), ...loadMarks(me, partner) };
  }

  /** your partner's app has your messages (and/or has read them) up to a newer moment: take it in and remember it */
  private raise(patch: Partial<ReceiptMarks>) {
    const next = raiseMarks(this.state, patch);
    if (next === this.state) return; // (raiseMarks hands back the same object when nothing moved)
    this.set({ deliveredUpTo: next.deliveredUpTo, readUpTo: next.readUpTo });
    saveMarks(this.me, this.partner, next);
  }

  private set(patch: Partial<ChatLiveState>) {
    const keys = Object.keys(patch) as (keyof ChatLiveState)[];
    if (keys.every(k => this.state[k] === patch[k])) return;
    if (patch.status !== undefined && patch.status !== 'connected' && this.state.status === 'connected') this.downSince = Date.now();
    this.state = { ...this.state, ...patch };
    this.listeners.forEach(l => l());
  }

  /**
   * Online = their heartbeat is recent, or they are in the presence list and no heartbeat has been heard yet (a join shows
   * up at once; their "hello" heartbeat follows a moment later). Once heartbeats are being heard they are what counts: a
   * phone that lost its signal stays in the presence list until the server notices (up to a minute), but its heartbeat
   * stops at once, so it is shown as offline within BEAT_TTL_MS. Going online is instant; going offline waits `grace`
   * (a reconnect blip must not flicker the dot), and not at all long after a deliberate goodbye.
   */
  private recompute(grace: number = OFFLINE_GRACE_MS) {
    const fresh = this.lastBeat > 0 && Date.now() - this.lastBeat < BEAT_TTL_MS;
    const alive = fresh || (this.partnerPresent && !this.beatSeen);
    window.clearTimeout(this.expireTimer);
    if (alive) {
      window.clearTimeout(this.offlineTimer);
      this.offlineDue = 0;
      this.lostAt = 0;
      this.set({ isOnline: true });
    } else if (this.state.isOnline) {
      // remember WHEN we lost them: the last sign of life if their heartbeat just stopped, otherwise right now (they left)
      if (!this.lostAt) this.lostAt = this.lastBeat > 0 ? this.lastBeat : Date.now();
      // (the presence update that follows a goodbye must not restart the countdown with the longer, blip-proof wait)
      const due = Date.now() + grace;
      if (!this.offlineDue || due < this.offlineDue) {
        window.clearTimeout(this.offlineTimer);
        this.offlineDue = due;
        this.offlineTimer = window.setTimeout(() => { this.offlineDue = 0; this.goOffline(); }, grace);
      }
    }
    // re-check right when the last heartbeat stops counting
    if (this.lastBeat > 0 && fresh) this.expireTimer = window.setTimeout(() => this.recompute(), Math.max(50, this.lastBeat + BEAT_TTL_MS - Date.now() + 50));
  }

  /** the partner cannot be typing any more */
  private stopTyping() {
    window.clearTimeout(this.typingTimer);
    this.set({ partnerTyping: false });
  }

  private goOffline() {
    this.stopTyping();
    this.set({ isOnline: false });
    // only if WE are connected: when our own link dropped we do not know when (or whether) they left
    if (this.joined && this.lostAt) this.noteSeen(this.lostAt);
    this.lostAt = 0;
    // what their own app reported (it may land a moment after they left) is looked up now and again shortly after
    void this.loadEvidence();
    window.clearTimeout(this.recheckTimer);
    this.recheckTimer = window.setTimeout(() => void this.loadEvidence(), 4000);
  }

  /** the partner was seen at this moment (or later): remember the newest, here and on this device */
  private noteSeen(at: number | null) {
    const capped = at === null ? null : Math.min(at, Date.now()); // (a clock a little ahead is never "in the future")
    const next = latestMoment(this.state.partnerLastSeen, capped);
    if (next === null || next === this.state.partnerLastSeen) return;
    saveSeen(this.me, this.partner, next);
    this.set({ partnerLastSeen: next });
  }

  /** connected = our channel is joined AND the first "who is here" answer arrived, so "Offline" is never claimed too early */
  private maybeConnected() {
    if (!this.joined || !this.synced) return;
    window.clearTimeout(this.settleTimer);
    this.set({ status: 'connected' });
  }

  async start() {
    // the safety net, and "I'm here"
    const look = () => { if (document.visibilityState === 'visible') void this.refresh(false); };
    // coming back to the tab (or the network): make sure the connection is up, say hello again and be in the presence list
    const wake = () => {
      look();
      if (document.visibilityState !== 'visible') return;
      if (!this.joined) {
        // not connected for a while and nothing is already being rebuilt: build a new connection now
        if (Date.now() - this.downSince > 3000 && Date.now() - this.lastReopen > 3000) void this.reopen();
        return;
      }
      this.comeBack();
      void this.loadEvidence();
    };
    // the app was left (a phone puts the page to sleep within moments) or the page is closing: say goodbye, so the other side
    // does not wait for the server to notice, and report our own "last seen". (A closing page cannot be relied on to get the
    // goodbye out: browsers drop requests with custom headers during unload, so a closed COMPUTER tab is noticed by the
    // server's own presence instead, a few seconds later. A phone says it while the app is still running, on "hidden".)
    const leave = (closing: boolean) => () => {
      void this.touchSeen(true);
      if (closing || this.leaveWhenHidden) this.goAway();
    };
    const hide = leave(false);
    const bye = leave(true);
    const visibility = () => { if (document.visibilityState === 'hidden') hide(); else wake(); };
    // down for too long (the library's own retries are not always enough): build a new channel
    const watch = () => {
      if (this.joined || this.reopening || this.reopenTimer !== undefined) return;
      if (Date.now() - this.downSince >= REOPEN_AFTER_MS) void this.reopen();
    };
    this.poll = window.setInterval(look, POLL_MS);
    this.beatTimer = window.setInterval(() => this.beat(), BEAT_MS);
    this.watchTimer = window.setInterval(watch, WATCH_MS);
    this.seenTimer = window.setInterval(() => { if (!this.away) void this.touchSeen(); }, SEEN_WRITE_MS);
    this.evidenceTimer = window.setInterval(() => { if (!this.state.isOnline && document.visibilityState === 'visible') void this.loadEvidence(); }, EVIDENCE_MS);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('focus', wake);
    window.addEventListener('online', wake);
    window.addEventListener('pagehide', bye);
    // (back from the browser's page cache: pagehide said goodbye, so say hello; an ordinary page load is not a "coming back")
    const restored = (e: Event) => { if ((e as PageTransitionEvent).persisted) wake(); };
    window.addEventListener('pageshow', restored);
    this.detach = () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('focus', wake);
      window.removeEventListener('online', wake);
      window.removeEventListener('pagehide', bye);
      window.removeEventListener('pageshow', restored);
    };

    await this.open();
    void this.refresh(false);
    void this.loadEvidence();
    void this.touchSeen();
  }

  /** say goodbye: the other side shows us offline right away, and nothing more is sent until we come back */
  private goAway() {
    this.away = true;
    void this.live?.send({ type: 'broadcast', event: 'hb', payload: { from: this.me, bye: true } }).catch(() => {});
    void this.live?.untrack().catch(() => {});
  }

  /** we are here (again): back in the presence list and say hello, so the other side shows us online at once */
  private comeBack() {
    const wasAway = this.away;
    this.away = false;
    this.beat(true);
    this.sendDays();
    if (wasAway) this.sendAck(true);
    void this.live?.track({ online_at: new Date().toISOString() }).catch(() => {});
    if (wasAway) void this.touchSeen(true);
  }

  /**
   * Tell the server we are here (the partner's "last seen" for us). The server stamps its OWN clock, so a phone whose clock is
   * wrong cannot make us look seen at the wrong time. Needs the one-time SQL migration; without it this quietly does nothing.
   */
  private async touchSeen(force = false) {
    if (this.stopped || lastSeenFunctions === 'missing' || this.touching) return;
    if (!force && Date.now() - this.lastTouch < 10_000) return;
    this.touching = true;
    this.lastTouch = Date.now();
    try {
      const { error } = await (supabase as any).rpc('touch_last_seen');
      if (error && isMissing(error)) lastSeenFunctions = 'missing';
    } catch { /* offline: the next time tries again */ } finally {
      this.touching = false;
    }
  }

  /**
   * Work out when the partner was last seen from what the database knows, and keep the newest:
   *  1. what their own app reported (server clock; converted to this device's clock using the server's "now")
   *  2. the newest message they sent you
   *  3. the newest of your messages that they read
   * (1 needs the SQL migration; 2 and 3 work without it, but only know about chatting, not about merely opening the app)
   */
  private async loadEvidence() {
    if (this.stopped || this.evidenceBusy) return;
    this.evidenceBusy = true;
    try {
      const reported = async (): Promise<number | null> => {
        if (lastSeenFunctions === 'missing') return null;
        const { data, error } = await (supabase as any).rpc('partner_last_seen');
        if (error) { if (isMissing(error)) lastSeenFunctions = 'missing'; return null; }
        const row = Array.isArray(data) ? data[0] : data;
        const at = momentOf(row?.last_seen_at);
        const serverNow = momentOf(row?.server_now);
        if (at === null) return null;
        return serverNow === null ? at : at - (serverNow - Date.now());
      };
      const newestSent = async (): Promise<number | null> => {
        const { data, error } = await supabase.from('messages').select('timestamp')
          .eq('sender_id', this.partner).eq('receiver_id', this.me).order('timestamp', { ascending: false }).limit(1);
        return !error && data && data[0] ? momentOf(data[0].timestamp) : null;
      };
      const newestRead = async (): Promise<number | null> => {
        const { data, error } = await supabase.from('messages').select('read_at')
          .eq('sender_id', this.me).eq('receiver_id', this.partner).not('read_at', 'is', null).order('read_at', { ascending: false }).limit(1);
        return !error && data && data[0] ? momentOf(data[0].read_at) : null;
      };
      const found = await Promise.all([reported(), newestSent(), newestRead()].map(p => p.catch(() => null)));
      if (!this.stopped) this.noteSeen(latestMoment(...found));
    } finally {
      this.evidenceBusy = false;
    }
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
      this.joined = false;
      this.synced = false;
      live
        .on('presence', { event: 'sync' }, () => {
          const present = (live.presenceState()[this.partner]?.length ?? 0) > 0;
          // they left on purpose: a heartbeat from a moment ago must not keep them looking online
          if (this.partnerPresent && !present) { this.lastBeat = 0; this.beatSeen = false; }
          this.partnerPresent = present;
          this.recompute();
          // Seeing them is a certain answer to "who is here?". Seeing NOBODY is not yet: the server's first list can arrive before
          // their entry has reached it (measured: ~150ms), so that case waits for the settle timer below. (online is already set
          // above, so the screen never sees "connected + offline" for a partner who is there)
          if (present && !this.synced) { this.synced = true; this.maybeConnected(); }
        })
        .on('broadcast', { event: 'hb' }, ({ payload }) => {
          if (payload?.from !== this.partner) return;
          if (payload.bye) {
            // a deliberate goodbye (tab closed, phone app left): they are gone now, not when the server gets round to noticing
            this.partnerPresent = false; this.lastBeat = 0; this.beatSeen = false;
            this.stopTyping(); // (somebody who just left is not typing)
            this.recompute(BYE_GRACE_MS);
            return;
          }
          this.lastBeat = Date.now();
          this.beatSeen = true;
          if (payload.hello) { this.beat(); this.sendDays(); this.sendAck(true); } // they just arrived: answer straight away so they see us at once
          this.recompute();
          if (!this.synced) { this.synced = true; this.maybeConnected(); } // they answered our hello: we know who is here
        })
        // their app says it has our messages up to this moment ("delivered": two grey ticks)
        .on('broadcast', { event: 'ack' }, ({ payload }) => {
          if (payload?.from !== this.partner) return;
          const upTo = Number(payload.upTo);
          if (Number.isFinite(upTo) && upTo > 0) this.raise({ deliveredUpTo: upTo });
        })
        // they have read our messages up to this moment ("read": two blue ticks); also fetch the saved `read_at`
        .on('broadcast', { event: 'read' }, ({ payload }) => {
          if (payload?.from !== this.partner) return;
          const upTo = Number(payload.upTo);
          if (Number.isFinite(upTo) && upTo > 0) this.raise({ readUpTo: upTo });
          void this.refresh(true);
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
            this.joined = true;
            // say "connected" with the first presence answer (or after a moment, whichever comes first)
            this.maybeConnected();
            window.clearTimeout(this.settleTimer);
            this.settleTimer = window.setTimeout(() => { this.recompute(); this.synced = true; this.maybeConnected(); }, SETTLE_MS);
            this.beat(true);
            this.sendDays();
            this.sendAck(true);
            // (a phone that is in the background right now joins quietly: it is not "here")
            if (!this.away) { try { await live.track({ online_at: new Date().toISOString() }); } catch { /* the heartbeat still tells them we are here */ } }
            void this.refresh(false);
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            // our own connection dropped: we cannot hear the partner for now (and what we last heard of them is stale)
            this.joined = false;
            this.synced = false;
            window.clearTimeout(this.settleTimer);
            this.partnerPresent = false;
            this.lastBeat = 0;
            this.beatSeen = false;
            this.set({ status: 'disconnected' });
            this.recompute();
            console.warn(`[live] chat channel ${status}`, err ?? '');
            // the library retries errors and time-outs by itself, but never re-joins a CLOSED channel: build a new one
            if (status === 'CLOSED') this.scheduleReopen();
          } else {
            this.joined = false;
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
    window.clearTimeout(this.settleTimer);
    window.clearTimeout(this.recheckTimer);
    window.clearInterval(this.seenTimer);
    window.clearInterval(this.evidenceTimer);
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
        supabase.from('messages').select('id, is_read, timestamp').or(conversation).order('timestamp', { ascending: false }).limit(5),
      ]);
      if (this.stopped) return;
      const patch: Partial<ChatLiveState> = {};
      if (!unread.error && unread.count !== null) patch.unreadCount = unread.count;
      if (!recent.error && recent.data) {
        const signature = recent.data.map(r => `${r.id}:${r.is_read ? 1 : 0}`).join('|');
        // the first look only learns what is there; it is not a change
        if (force || (this.signature !== null && signature !== this.signature)) patch.tick = this.state.tick + 1;
        this.signature = signature;
        // this device now has the conversation up to its newest message: tell the partner's app ("delivered")
        this.newestSeen = Math.max(this.newestSeen, newestMoment(recent.data));
      } else if (force) {
        patch.tick = this.state.tick + 1;
      }
      this.set(patch);
      this.sendAck();
    } finally {
      this.busy = false;
      if (this.again) { this.again = false; void this.refresh(true); }
    }
  }

  sendTyping(typing: boolean) {
    if (!this.joined) return;
    void this.live?.send({ type: 'broadcast', event: 'typing', payload: { user_id: this.me, is_typing: typing } }).catch(() => {});
  }

  /** "I'm here" (hello = I just arrived, please answer) */
  private beat(hello = false) {
    if (!this.joined || this.away) return;
    void this.live?.send({ type: 'broadcast', event: 'hb', payload: { from: this.me, hello } }).catch(() => {});
  }

  /** tell the other side the chat just changed (a message was sent, or read), so it updates straight away */
  notify() {
    void this.live?.send({ type: 'broadcast', event: 'sync', payload: { from: this.me } }).catch(() => {});
  }

  /**
   * "This device has the conversation up to <moment>" (so those messages of the partner's show two grey ticks). Only sent
   * when there is something new to say, or when forced (the partner just arrived and may have missed the last one).
   */
  private sendAck(force = false) {
    if (!this.joined || this.newestSeen <= 0) return;
    if (!force && this.newestSeen <= this.told) return;
    this.told = this.newestSeen;
    void this.live?.send({ type: 'broadcast', event: 'ack', payload: { from: this.me, upTo: this.newestSeen } }).catch(() => {});
  }

  /** the open chat just marked the partner's messages up to this moment as read: their ticks turn blue right now */
  announceRead(upTo: number) {
    if (!(upTo > 0)) return;
    this.newestSeen = Math.max(this.newestSeen, upTo);
    void this.live?.send({ type: 'broadcast', event: 'read', payload: { from: this.me, upTo } }).catch(() => {});
  }

  /** the days you saved a memory on: told to your partner now and whenever they arrive (dates only, never the memories) */
  shareDays(days: string[]) {
    const next = cleanDays(days);
    if (this.myDays && sameDays(this.myDays, next)) return;
    this.myDays = next;
    this.sendDays();
  }

  private sendDays() {
    if (this.myDays === null || !this.joined) return;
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
    announceRead: (upTo: number) => { if (key) registry.get(key)?.live.announceRead(upTo); },
    refresh: () => { if (key) void registry.get(key)?.live.refresh(true); },
    shareDays: (days: string[]) => { if (key) registry.get(key)?.live.shareDays(days); },
  }), [key]);
  return { ...state, ...actions };
}
