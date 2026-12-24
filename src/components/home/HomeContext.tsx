import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useMemories } from '@/hooks/useMemories';
import { usePartnerMemories } from '@/hooks/usePartnerMemories';
import { useAlbums } from '@/hooks/useAlbums';
import { useGoals } from '@/hooks/useGoals';
import { useImportantDates } from '@/hooks/useImportantDates';
import { useChatStatus } from '@/hooks/useChatStatus';
import { useHomeNotifications } from '@/hooks/useHomeNotifications';
import { useCoupleMemoryDays } from '@/hooks/useCoupleMemoryDays';
import { dayOf, memoryStreak } from '@/lib/memoryStreak';
import { chatViewers, prefetchConversation } from '@/lib/chatCache';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { signChatAttachment } from '@/utils/getSignedChatAttachmentUrl';
import { defaultLayout, layoutStorageKey, normalizeLayout, type Layout } from '@/lib/dashboardLayout';

/**
 * One place that loads everything the new home needs, so the hub and every feature page share the same data
 * (the data hooks keep local state, so each extra caller would fetch and cache its own copy) and the same three
 * overlays: add a memory, chat, profile / partner setup.
 */

export type MemoryDraft = { photos: string[] };
type Profile = { avatar_url?: string | null; avatar_emoji?: string | null; display_name?: string | null; email?: string | null };

type HomeData = {
  userId: string;
  userEmail: string;
  profile: Profile | null;
  partnerId: string | null;
  /** undefined while we are still looking for the partner */
  partnerLookupDone: boolean;
  partnerProfile: Profile | null;
  myName: string;
  partnerName: string;

  /** yours and the ones your partner shares with you, newest first */
  memories: ReturnType<typeof useMemories>['memories'];
  /** only your own (albums are made of these) */
  myMemories: ReturnType<typeof useMemories>['memories'];
  /** your linked partner's name, or null */
  sharedBy: string | null;
  /** still waiting for your partner's memories */
  theirsLoading: boolean;
  setShared: (id: string, shared: boolean) => Promise<void>;
  memoriesLoading: boolean;
  toggleFavorite: ReturnType<typeof useMemories>['toggleFavorite'];
  deleteMemory: ReturnType<typeof useMemories>['deleteMemory'];

  albums: ReturnType<typeof useAlbums>['albums'];
  goals: ReturnType<typeof useGoals>['goals'];
  goalsLoading: boolean;
  addGoal: ReturnType<typeof useGoals>['addGoal'];
  toggleGoal: ReturnType<typeof useGoals>['toggleGoal'];
  deleteGoal: ReturnType<typeof useGoals>['deleteGoal'];

  dates: ReturnType<typeof useImportantDates>['dates'];
  datesLoading: boolean;
  addDate: ReturnType<typeof useImportantDates>['addDate'];
  deleteDate: ReturnType<typeof useImportantDates>['deleteDate'];

  /** consecutive days (ending today, or yesterday) that have a memory */
  streak: number;
  chat: { unreadCount: number; partnerTyping: boolean; isOnline: boolean; status: 'connecting' | 'connected' | 'disconnected'; tick: number; partnerLastSeen: number | null };

  addMemoryOpen: boolean;
  setAddMemoryOpen: (open: boolean) => void;
  /** what the "Add memory" form starts with (a chat picture, or photos picked on the dashboard); null for an empty one */
  memoryDraft: MemoryDraft | null;
  /** open "Add memory" already filled in with this */
  startMemory: (draft: MemoryDraft) => void;
  uploadPhoto: ReturnType<typeof useMemories>['uploadPhoto'];
  clearMemoryDraft: () => void;
  /** copy a chat photo into the memories bucket and open "Add memory" with it already attached */
  startMemoryFromChatPhoto: (rawUrl: string, filename?: string) => Promise<void>;
  chatOpen: boolean;
  setChatOpen: (open: boolean) => void;
  /** the chat opens as a side bar; this makes it fill the screen (always false while the chat is closed) */
  chatExpanded: boolean;
  setChatExpanded: (expanded: boolean) => void;
  profileOpen: boolean;
  setProfileOpen: (open: boolean) => void;

  /** "Customise your dashboard": which blocks show on the home screen and in what order (kept per user in this browser) */
  layout: Layout;
  setLayout: (layout: Layout) => void;
  customizeOpen: boolean;
  setCustomizeOpen: (open: boolean) => void;
};

const Ctx = createContext<HomeData | null>(null);

export const useHome = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useHome must be used inside <HomeProvider>');
  return v;
};

function loadLayout(userId: string | undefined): Layout {
  if (!userId) return defaultLayout();
  try {
    return normalizeLayout(JSON.parse(localStorage.getItem(layoutStorageKey(userId)) ?? 'null'));
  } catch {
    return defaultLayout();
  }
}

/**
 * The chat is an overlay, not a page, so on its own the phone's Back button (or the browser's) would leave the
 * dashboard altogether. Opening it therefore adds one history step marked with this key: Back pops that step, which
 * closes the chat and leaves you on the dashboard you were on.
 */
const CHAT_MARK = '__ccChat';
const onChatEntry = () => typeof window !== 'undefined' && !!window.history.state?.[CHAT_MARK];

export function HomeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { memories: myMemories, loading: memoriesLoading, toggleFavorite, deleteMemory, updateMemory, uploadPhoto } = useMemories();
  const { name: sharedBy, memories: theirMemories, loading: theirsLoading } = usePartnerMemories();
  const memories = useMemo(
    () => (theirMemories.length ? [...myMemories, ...theirMemories].sort((a, b) => (b.memory_date || '').localeCompare(a.memory_date || '')) : myMemories),
    [myMemories, theirMemories]
  );
  const { albums } = useAlbums();
  const { goals, loading: goalsLoading, addGoal, toggleGoal, deleteGoal } = useGoals();
  const { dates, loading: datesLoading, addDate, deleteDate } = useImportantDates();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [partnerId, setPartnerId] = useState<string | null>(null);
  const [partnerLookupDone, setPartnerLookupDone] = useState(false);
  const [partnerProfile, setPartnerProfile] = useState<Profile | null>(null);
  const [addMemoryOpen, setAddMemoryOpen] = useState(false);
  const [memoryDraft, setMemoryDraft] = useState<MemoryDraft | null>(null);
  const startMemory = useCallback((draft: MemoryDraft) => { setMemoryDraft(draft); setAddMemoryOpen(true); }, []);
  // a refresh on the chat's history step keeps the chat open
  const [chatOpen, setChatOpen] = useState(onChatEntry);
  const chatOpenRef = useRef(chatOpen);
  const [chatExpanded, setChatExpandedState] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [layout, setLayoutState] = useState<Layout>(() => loadLayout(user?.id));

  const chat = useChatStatus(partnerId);

  // calendar reminders, "partner wrote" alerts and the push subscription (all silent unless notifications are switched on)
  const partnerDisplayName = partnerProfile?.display_name || partnerProfile?.email?.split('@')[0] || (partnerId ? 'Your partner' : '');
  useHomeNotifications({ userId: user?.id, dates, datesReady: !datesLoading, unreadCount: chat.unreadCount, partnerName: partnerDisplayName });

  // Get the conversation ready in the background (lib/chatCache.ts), and again whenever it changed while the chat is closed,
  // so opening the chat shows every message at once instead of an empty screen that fills in.
  const chatTick = chat.tick;
  useEffect(() => {
    if (user?.id && partnerId && !chatViewers.any()) void prefetchConversation(user.id, partnerId);
  }, [user?.id, partnerId, chatTick]);

  // a different account on the same browser gets its own layout
  const userKey = user?.id;
  useEffect(() => { setLayoutState(loadLayout(userKey)); }, [userKey]);
  const setLayout = useCallback((next: Layout) => {
    setLayoutState(next);
    if (!userKey) return;
    try { localStorage.setItem(layoutStorageKey(userKey), JSON.stringify(next)); } catch { /* private mode: the layout just lasts this visit */ }
  }, [userKey]);

  // These look-ups are keyed by the user's id, NOT the `user` object: Supabase hands out a new `user` object every time the
  // tab regains focus or the login token is renewed, and re-running them each time blanked the partner (and with it the chat,
  // which fell back to "Looking for your partner...") over and over.
  const myId = user?.id;

  // your own profile (re-read after the profile dialog closes, so a new name / photo shows up straight away)
  useEffect(() => {
    if (!myId) return;
    let cancelled = false;
    supabase
      .from('profiles')
      .select('avatar_url, avatar_emoji, display_name, email')
      .eq('user_id', myId)
      .maybeSingle()
      .then(({ data, error }) => { if (!cancelled && !error && data) setProfile(data); });
    return () => { cancelled = true; };
  }, [myId, profileOpen]);

  // a different account: forget the old partner until the new one is found
  useEffect(() => {
    setPartnerLookupDone(false);
    setPartnerId(null);
  }, [myId]);

  // the accepted partner (most recent accepted couple). Only the very first look-up counts as "still looking": later ones
  // (after the profile dialog closes) quietly update the partner without taking the chat away.
  useEffect(() => {
    if (!myId) return;
    let cancelled = false;
    supabase
      .from('couples')
      .select('id, user1_id, user2_id, status')
      .or(`user1_id.eq.${myId},user2_id.eq.${myId}`)
      .eq('status', 'accepted')
      .order('created_at', { ascending: false })
      .limit(1)
      .then(({ data, error }) => {
        if (cancelled) return;
        if (!error) {
          const couple = data && data.length > 0 ? data[0] : null;
          setPartnerId(couple ? (couple.user1_id === myId ? couple.user2_id : couple.user1_id) : null);
        }
        setPartnerLookupDone(true);
      });
    return () => { cancelled = true; };
  }, [myId, profileOpen]);

  useEffect(() => {
    if (!partnerId) { setPartnerProfile(null); return; }
    let cancelled = false;
    supabase
      .from('profiles')
      .select('avatar_url, avatar_emoji, display_name, email')
      .eq('user_id', partnerId)
      .maybeSingle()
      .then(({ data, error }) => { if (!cancelled) setPartnerProfile(!error && data ? data : null); });
    return () => { cancelled = true; };
  }, [partnerId]);

  // The streak is the COUPLE's: a day counts when either of you saved a memory. Memories are private, so a login only sees its
  // own; your partner's days (plain dates, never the memories) reach you two ways, whichever works: from the database function
  // `couple_memory_days()` (needs the one-time SQL migration) and over your live chat connection (needs nothing: each of you
  // tells the other which days you saved memories on, and it is remembered on this device).
  const myDays = useMemo(() => [...new Set(myMemories.map(m => dayOf(m.memory_date)).filter(Boolean))].sort(), [myMemories]);
  const sharedDays = chat.shareDays;
  useEffect(() => { if (!memoriesLoading) sharedDays(myDays); }, [memoriesLoading, myDays, sharedDays]);
  const databaseDays = useCoupleMemoryDays(myId, partnerId);
  const streak = useMemo(
    () => memoryStreak([...myDays, ...databaseDays, ...chat.partnerDays]),
    [myDays, databaseDays, chat.partnerDays]
  );

  const setAdd = useCallback((o: boolean) => setAddMemoryOpen(o), []);
  const clearMemoryDraft = useCallback(() => setMemoryDraft(null), []);

  // "Save to memories" on a chat photo: the chat's copy is private and its link expires, so the picture is copied into
  // the memories bucket first, then the Add memory form opens with it attached (the chat stays open behind it)
  const uploadRef = useRef(uploadPhoto);
  uploadRef.current = uploadPhoto;
  const startMemoryFromChatPhoto = useCallback(async (rawUrl: string, filename?: string) => {
    let file: File;
    try {
      const link = await signChatAttachment(rawUrl);
      if (!link) throw new Error('no link for the photo');
      const res = await fetch(link);
      if (!res.ok) throw new Error(`the photo could not be downloaded (${res.status})`);
      const blob = await res.blob();
      const ext = ((blob.type.split('/')[1] || filename?.split('.').pop() || 'jpg').replace(/[^a-z0-9]/gi, '') || 'jpg').toLowerCase();
      file = new File([blob], `chat-photo.${ext}`, { type: blob.type || 'image/jpeg' });
    } catch (err) {
      console.error('Could not get the chat photo:', err);
      toast({ title: "Couldn't open that photo", description: 'Please try again in a moment.', variant: 'destructive' });
      return;
    }
    try {
      const path = await uploadRef.current(file); // shows its own message if it fails
      setMemoryDraft({ photos: [path] });
      setAddMemoryOpen(true);
    } catch { /* already reported */ }
  }, []);
  // the chat always opens as a side bar: leaving it also leaves full screen
  const applyChat = useCallback((o: boolean) => {
    chatOpenRef.current = o;
    setChatOpen(o);
    if (!o) setChatExpandedState(false);
  }, []);
  const setChat = useCallback((o: boolean) => {
    if (o) {
      if (!chatOpenRef.current && !onChatEntry()) {
        try { window.history.pushState({ ...window.history.state, [CHAT_MARK]: true }, ''); } catch { /* the chat still opens, Back just leaves the page */ }
      }
      applyChat(true);
    } else {
      const ownStep = onChatEntry();
      applyChat(false);
      if (ownStep) window.history.back(); // remove the step the chat added; the popstate below finds the chat already closed
    }
  }, [applyChat]);

  // Back / Forward: the chat is open exactly while we are on its own history step
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const marked = !!e.state?.[CHAT_MARK];
      // landed on a step of a chat that is already closed (you left it with the page open next to it): step over it
      if (marked && !chatOpenRef.current) { window.history.back(); return; }
      applyChat(marked);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [applyChat]);

  // tapping a "<partner> sent you a message" notification opens the app on /dashboard?chat=1: open the chat and tidy the address
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('chat') !== '1') return;
    params.delete('chat');
    const rest = params.toString();
    window.history.replaceState(window.history.state, '', window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash);
    setChat(true);
  }, [setChat]);

  const setChatExpanded = useCallback((e: boolean) => setChatExpandedState(e), []);
  const setProf = useCallback((o: boolean) => setProfileOpen(o), []);

  const userEmail = user?.email ?? '';
  const myName = profile?.display_name || userEmail.split('@')[0] || 'You';
  const partnerName = partnerProfile?.display_name || partnerProfile?.email?.split('@')[0] || (partnerId ? 'Your partner' : '');

  if (!user) return null;

  const value: HomeData = {
    userId: user.id, userEmail, profile, partnerId, partnerLookupDone, partnerProfile, myName, partnerName,
    startMemory, uploadPhoto, memories, myMemories, sharedBy, theirsLoading, memoriesLoading, toggleFavorite, deleteMemory,
    setShared: async (id: string, shared: boolean) => { await updateMemory(id, { shared }).catch(() => { /* the hook already shows an error */ }); },
    albums, goals, goalsLoading, addGoal, toggleGoal, deleteGoal,
    dates, datesLoading, addDate, deleteDate,
    streak, chat,
    addMemoryOpen, setAddMemoryOpen: setAdd, memoryDraft, clearMemoryDraft, startMemoryFromChatPhoto, chatOpen, setChatOpen: setChat, chatExpanded: chatOpen && chatExpanded, setChatExpanded,
    profileOpen, setProfileOpen: setProf,
    layout, setLayout, customizeOpen, setCustomizeOpen,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
