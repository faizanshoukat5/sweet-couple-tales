import { useState, useEffect, useRef, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useMemories } from '@/hooks/useMemories';
import { toast } from '@/hooks/use-toast';
import { useAlbums } from '@/hooks/useAlbums';
import { useGoals } from '@/hooks/useGoals';
import { useNotifications } from '@/hooks/useNotifications';
import { useImportantDates } from '@/hooks/useImportantDates';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Heart, Calendar, Tag, Search, Grid, List, User } from 'lucide-react';
import CreateMemoryModal from '@/components/CreateMemoryModal';
import MemoryCard from '@/components/MemoryCard';
import VirtualizedMemoryList from '@/components/VirtualizedMemoryList';
import ProfileSetup from '@/components/ProfileSetup';
import GoalsList from '@/components/GoalsList';
import ImportantDates from '@/components/ImportantDates';
import AlbumsList from '@/components/AlbumsList';
import AlbumBrowser from '@/components/AlbumBrowser';
import SharedCalendar from '@/components/SharedCalendar';
import CoupleChat from '@/components/CoupleChat';
import { useLocation } from 'react-router-dom';
import { MoodTracker } from '@/components/MoodTracker';
import { LoveNotesWidget } from '@/components/LoveNotesWidget';
import { DateIdeasWidget } from '@/components/DateIdeasWidget';
import { LoveLanguageQuiz, PartnerQuizResults, CycleTrackerCard } from '@/components';
import { useMoods } from '@/hooks/useMoods';
import { supabase } from '@/integrations/supabase/client';
import SectionCard from '@/components/SectionCard';
import MemoryCollectionHero from '@/components/MemoryCollectionHero';
import DashboardBackground from '@/components/DashboardBackground';
import StatsBar, { StatCard } from '@/components/StatsBar';
import QuickActionsFab from '@/components/QuickActionsFab';
import ChatLauncher from '@/components/ChatLauncher';
import { useChatStatus } from '@/hooks/useChatStatus';

// ChatSidePanel: focus trap, ESC close, improved header, smooth slide
function ChatSidePanel({ open, onClose, partnerId, setShowProfileSetup }) {
  const panelRef = useRef(null);
  useEffect(() => {
    if (!open) return;
    const focusable = panelRef.current?.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (focusable && focusable.length) {
      focusable[0].focus();
    }
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && focusable && focusable.length) {
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey ? document.activeElement === first : document.activeElement === last) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  return (
    <>
      {/* Backdrop */}
      {open && (
        <div
          className="fixed inset-0 bg-black/50 z-[100] transition-opacity"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      
      {/* Panel */}
      <aside
        ref={panelRef}
        className={
          'fixed inset-y-0 right-0 z-[101] w-full sm:w-[420px] max-w-full bg-background dark:bg-card rounded-l-2xl shadow-2xl border-l border-border flex flex-col transition-transform duration-300 ease-in-out overflow-hidden ' +
          (open ? 'translate-x-0' : 'translate-x-full')
        }
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b bg-gradient-to-r from-rose-50 to-pink-50 rounded-tl-2xl shadow-sm flex-shrink-0">
          <h3 className="font-serif text-lg font-bold text-rose-600 flex items-center gap-2"><Heart className="w-5 h-5" /> Chat</h3>
          <Button size="icon" variant="ghost" onClick={onClose} className="h-8 w-8" aria-label="Close chat">✕</Button>
        </div>
        <div className="flex-1 overflow-hidden w-full min-h-0 flex flex-col">
          {partnerId === undefined ? (
            <div className="flex flex-col items-center justify-center h-full gap-4 text-muted-foreground">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              Looking for your partner...
            </div>
          ) : !partnerId ? (
            <div className="flex flex-col items-center justify-center h-full gap-4 px-6 text-center">
              <Heart className="w-16 h-16 text-muted-foreground" />
              <div>
                <h3 className="text-lg font-semibold mb-2">No Partner Connected</h3>
                <p className="text-muted-foreground mb-4">Complete your profile setup and select your partner to start chatting together!</p>
                <Button variant="romantic" onClick={() => { onClose(); setShowProfileSetup(true); }}>
                  <User className="w-4 h-4 mr-2" /> Setup Profile & Partner
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
              <CoupleChat partnerId={partnerId} />
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

const Dashboard = () => {
  const { user } = useAuth();
  const { memories, loading } = useMemories();
  const { albums } = useAlbums();
  const { goals } = useGoals();
  const { permission, sendInstantNotification, requestPermission } = useNotifications();
  const { dates: importantDates } = useImportantDates();
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const searchRef = useRef<HTMLInputElement | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortMode, setSortMode] = useState<'newest' | 'oldest' | 'favorites' | 'date-asc'>('newest');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showProfileSetup, setShowProfileSetup] = useState(false);
  const [showAlbumBrowser, setShowAlbumBrowser] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatOpenedOnce, setChatOpenedOnce] = useState<boolean>(() => {
    try { return localStorage.getItem('chatOpenedOnce') === '1'; } catch { return false; }
  });
  const [profile, setProfile] = useState<{ avatar_url?: string, display_name?: string } | null>(null);
  const [partnerId, setPartnerId] = useState<string | null>(null);
  const [partnerProfile, setPartnerProfile] = useState<{ display_name?: string; email?: string; avatar_url?: string } | null>(null);
  const location = useLocation();
  const { unreadCount, partnerTyping, isOnline } = useChatStatus(partnerId);

  // The Dashboard uses the sunset color scheme (same palette as the home page). Dialogs, toasts and the nav live
  // outside this component's tree or in a portal on <body>, so the theme class goes on <body> (removed when leaving).
  useEffect(() => {
    document.body.classList.add('theme-sunset');
    return () => document.body.classList.remove('theme-sunset');
  }, []);

  // Derived: upcoming important dates within next 30 days
  const upcomingDates = importantDates.filter(d => {
    const date = new Date(d.date);
    const now = new Date();
    const diff = (date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
    return diff >= 0 && diff <= 30;
  });

  // Daily memory-adding streak (consecutive days including today)
  const streak = useMemo(() => {
    if (!memories || memories.length === 0) return 0;
    const dates = new Set(
      memories
        .map(m => (m.memory_date || '').split('T')[0])
        .filter(Boolean)
    );
    let days = 0;
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    while (dates.has(d.toISOString().split('T')[0])) {
      days++;
      d.setDate(d.getDate() - 1);
    }
    return days;
  }, [memories]);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm), 250);
    return () => clearTimeout(t);
  }, [searchTerm]);

  let filteredMemories = memories.filter(memory => {
    const matchesSearch = !debouncedSearch || 
      memory.title.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      memory.content?.toLowerCase().includes(debouncedSearch.toLowerCase());
    
    const matchesTag = !selectedTag || memory.tags.includes(selectedTag);
    
    return matchesSearch && matchesTag;
  });

  // Apply sort
  filteredMemories = [...filteredMemories].sort((a,b) => {
    if (sortMode === 'favorites') {
      if (a.is_favorite === b.is_favorite) return b.memory_date.localeCompare(a.memory_date);
      return a.is_favorite ? -1 : 1;
    }
    if (sortMode === 'oldest') return a.memory_date.localeCompare(b.memory_date);
    if (sortMode === 'date-asc') return a.memory_date.localeCompare(b.memory_date);
    // newest default
    return b.memory_date.localeCompare(a.memory_date);
  });

  const favoriteMemories = filteredMemories.filter(memory => memory.is_favorite);
  const allTags = [...new Set(memories.flatMap(memory => memory.tags))];

  // Debug: reset filters on mount once (in case stale state hid list)
  useEffect(() => {
    setSelectedTag(null);
    setSearchTerm('');
  }, []);


  useEffect(() => {
    // Check for today's anniversaries and send notifications
    if (permission === 'granted' && memories.length > 0) {
      const today = new Date();
      const todayString = today.toISOString().split('T')[0];
      
      memories.forEach(memory => {
        const memoryDate = new Date(memory.memory_date);
        const memoryDateString = `${today.getFullYear()}-${String(memoryDate.getMonth() + 1).padStart(2, '0')}-${String(memoryDate.getDate()).padStart(2, '0')}`;
        
        if (memoryDateString === todayString && memoryDate.getFullYear() !== today.getFullYear()) {
          sendInstantNotification(
            'Anniversary Today! 🎉',
            `Today marks the anniversary of "${memory.title}"`
          );
        }
      });
    }
  }, [memories, permission, sendInstantNotification]);

  useEffect(() => {
    if (!importantDates.length) return;
    const today = new Date();
    importantDates.forEach(date => {
      const eventDate = new Date(date.date);
      if (
        eventDate.getDate() === today.getDate() &&
        eventDate.getMonth() === today.getMonth()
      ) {
        // Show toast notification
        toast({
          title: `Today is ${date.title}! 🎉`,
          description: `Don't forget to celebrate your special day.`,
          variant: 'default',
        });
      }
    });
  }, [importantDates]);

  useEffect(() => {
    if (location.state?.openCreate) {
      setShowCreateModal(true);
    }
    // Hash navigation for dashboard sections with retry
    const hash = window.location.hash;
    if (hash) {
      const sectionMap = {
        '#albums': 'albums',
        '#calendar': 'calendar',
        '#goals': 'goals',
        '#dates': 'dates',
        '#memories': 'memories',
        '#chat': 'chat',
      };
      const sectionId = sectionMap[hash];
      if (sectionId) {
        let attempts = 0;
        const scrollToSection = () => {
          if (sectionId === 'chat') {
            setShowChat(true);
          } else if (attempts < 5) {
            const el = document.getElementById(sectionId) || document.querySelector(`.${sectionId}-section`);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth' });
            } else {
              attempts++;
              setTimeout(scrollToSection, 200);
            }
          }
        };
        setTimeout(scrollToSection, 300);
      }
    }
  }, [location]);

  useEffect(() => {
    const fetchProfile = async () => {
      if (!user) return;
      const { data, error } = await supabase
        .from('profiles')
        .select('avatar_url, display_name')
        .eq('user_id', user.id)
        .maybeSingle();
      if (!error && data) setProfile(data);
    };
    fetchProfile();
  }, [user, showProfileSetup]); // refetch after profile setup closes

  useEffect(() => {
    const fetchPartnerId = async () => {
      if (!user) return;
      
      console.log('Fetching partner for user:', user.id);
      
      const { data, error } = await supabase
        .from('couples')
        .select('id, user1_id, user2_id, status')
        .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
        .eq('status', 'accepted')
        .order('created_at', { ascending: false })
        .limit(1);
      
      console.log('Couples query result:', data, error);
      
      if (!error && data && data.length > 0) {
        const couple = data[0];
        const otherId = couple.user1_id === user.id ? couple.user2_id : couple.user1_id;
        console.log('Setting partner ID to:', otherId);
        setPartnerId(otherId);
      } else {
        console.log('No partner found or error occurred:', error);
        setPartnerId(null);
      }
    };
    fetchPartnerId();
  }, [user]);

  useEffect(() => {
    if (!partnerId) {
      setPartnerProfile(null);
      return;
    }
    const fetchPartnerProfile = async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('display_name, email, avatar_url')
        .eq('user_id', partnerId)
        .maybeSingle();
      if (!error && data) setPartnerProfile(data);
      else setPartnerProfile(null);
    };
    fetchPartnerProfile();
  }, [partnerId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="text-muted-foreground">Loading your beautiful memories...</p>

        </div>
        {/* Love Notes Widget */}
        <LoveNotesWidget />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-background">
      <DashboardBackground />
  <div className="relative w-full px-4 md:px-8 py-8">
        {/* Love Note: a slim, centered banner at the very top */}
        <div className="mx-auto mb-6 max-w-4xl [&>*]:mb-0">
          <LoveNotesWidget compact />
        </div>

        {/* Stats Summary (improved responsive grid) */}
  <div className="mb-6">
    {/* 6-column grid from sm up: the first three cards take 2 columns each and the last two take 3 each, so the
        3 + 2 wrap between 640px and 1280px fills both rows (no empty slot); xl goes back to five across. */}
    <div className="grid grid-cols-2 sm:grid-cols-6 xl:grid-cols-5 gap-4">
      <div className="col-span-1 sm:col-span-2 xl:col-span-1">
  <Card className="p-0 rounded-2xl shadow-lg border border-rose-50 bg-white">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="w-12 h-12 rounded-full bg-rose-50 flex items-center justify-center text-rose-600 shadow-sm">
              <Heart className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="text-xs text-muted-foreground">Memories</div>
              <div className="text-2xl font-bold text-rose-700">{memories.length}</div>
              <div className="text-sm text-muted-foreground mt-1"><Heart className="inline w-3 h-3 mr-1" /> {memories.filter(m=>m.is_favorite).length} favorites</div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="col-span-1 sm:col-span-2 xl:col-span-1">
  <Card className="p-0 rounded-2xl shadow-lg border border-rose-50 bg-white">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="w-12 h-12 rounded-full bg-pink-50 flex items-center justify-center text-pink-600 shadow-sm">
              <Grid className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="text-xs text-muted-foreground">Albums</div>
              <div className="text-2xl font-bold text-rose-700">{albums.length}</div>
              <div className="text-sm text-muted-foreground mt-1">Organized</div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="col-span-1 sm:col-span-2 xl:col-span-1">
  <Card className="p-0 rounded-2xl shadow-lg border border-rose-50 bg-white">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="w-12 h-12 rounded-full bg-rose-50 flex items-center justify-center text-rose-600 shadow-sm">
              <Plus className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="text-xs text-muted-foreground">Goals</div>
              <div className="text-2xl font-bold text-rose-700">{goals.length}</div>
              <div className="text-sm text-muted-foreground mt-1">{goals.filter(g=>g.completed).length} completed</div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="col-span-1 sm:col-span-3 xl:col-span-1">
  <Card className="p-0 rounded-2xl shadow-lg border border-rose-50 bg-white">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="w-12 h-12 rounded-full bg-pink-50 flex items-center justify-center text-pink-600 shadow-sm">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="text-xs text-muted-foreground">Upcoming Dates</div>
              <div className="text-2xl font-bold text-rose-700">{upcomingDates.length}</div>
              <div className="text-sm text-muted-foreground mt-1">Next 30 days</div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="col-span-2 sm:col-span-3 xl:col-span-1">
  <Card className="p-0 rounded-2xl shadow-lg border border-rose-50 bg-white">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="w-12 h-12 rounded-full bg-rose-100 flex items-center justify-center text-rose-800 shadow-sm">
              <User className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="text-xs text-muted-foreground">Partner</div>
              <div className="text-2xl font-bold text-rose-700">{partnerProfile?.display_name || partnerProfile?.email || '—'}</div>
              <div className="text-sm text-muted-foreground mt-1">Connection</div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  </div>

        {/* Memory Collection + Memories side by side (two equal halves) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-start mb-8">
          <div className="min-w-0 [&>*]:mb-0 lg:sticky lg:top-20">
        {/* Memory Collection block: greeting + at-a-glance cards */}
        <MemoryCollectionHero
          profile={profile}
          userEmail={user?.email}
          partnerId={partnerId}
          partnerProfile={partnerProfile}
          memories={memories}
          importantDates={importantDates}
          streak={streak}
          isOnline={isOnline}
          partnerTyping={partnerTyping}
          onAddMemory={() => setShowCreateModal(true)}
          onConnectPartner={() => setShowProfileSetup(true)}
        />
          </div>
          <div className="min-w-0">
  {/* Memory Debug Info (removed for production) */}
        {/* Memory Tabs */}
  <SectionCard
          id="memories"
          title="Memories"
          subtitle="Browse, filter & cherish your story"
          icon={<Calendar className="w-6 h-6" />}
          padded={false}
          className="memory-section"
        >
          {/* Search, filters & sort live at the top of the Memories block */}
          <div className="p-6 border-b border-rose-100/70 bg-rose-50/40">
            <div className="flex flex-col 2xl:flex-row gap-4 2xl:items-center">
              <div className="relative flex-1">
                <label htmlFor="dashboard-search" className="sr-only">Search your memories</label>
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-rose-300 w-5 h-5" aria-hidden />
                 <Input
                   id="dashboard-search"
                   ref={searchRef}
                   placeholder="Search your memories..."
                   value={searchTerm}
                   onChange={(e) => setSearchTerm(e.target.value)}
                   className="pl-12 pr-4 py-3 rounded-xl border-rose-200 focus:ring-rose-300 text-base"
                   aria-label="Search your memories"
                 />
              </div>
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-2">
                  <Button
                    variant={viewMode === 'grid' ? 'romantic' : 'outline'}
                    size="icon"
                    onClick={() => setViewMode('grid')}
                    className="rounded-full"
                    title="Grid view"
                    aria-pressed={viewMode === 'grid'}
                  >
                    <Grid className="w-5 h-5" />
                  </Button>
                  <Button
                    variant={viewMode === 'list' ? 'romantic' : 'outline'}
                    size="icon"
                    onClick={() => setViewMode('list')}
                    className="rounded-full"
                    title="List view"
                    aria-pressed={viewMode === 'list'}
                  >
                    <List className="w-5 h-5" />
                  </Button>
                </div>
                <div className="relative">
                  <label htmlFor="sort-mode" className="sr-only">Sort memories</label>
                  <select
                    id="sort-mode"
                    value={sortMode}
                    onChange={e => setSortMode(e.target.value as any)}
                    className="appearance-none pl-4 pr-8 py-2 rounded-full border border-rose-200 bg-white text-rose-600 text-sm font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-300"
                    title="Sort memories"
                  >
                    <option value="newest">Newest</option>
                    <option value="oldest">Oldest</option>
                    <option value="favorites">Favorites First</option>
                    <option value="date-asc">Date Asc</option>
                  </select>
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-rose-400 text-xs">▼</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => { setSelectedTag(null); setSearchTerm(''); searchRef.current?.focus(); }} className="rounded-full">Clear</Button>
                  <Button variant="romantic" size="sm" onClick={() => setShowAlbumBrowser(true)} className="rounded-full">View Albums</Button>
                </div>
              </div>
            </div>
             {allTags.length > 0 && (
               <div className="mt-4 flex gap-2 overflow-x-auto w-full pb-2 scrollbar-thin" style={{ WebkitOverflowScrolling: 'touch' }}>
                <span className="text-sm text-muted-foreground mr-2">Tags:</span>
                <Button
                  variant={selectedTag === null ? 'romantic' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedTag(null)}
                  className="rounded-full px-4"
                >
                  All
                </Button>
                {allTags.map(tag => (
                  <Button
                    key={tag}
                    variant={selectedTag === tag ? 'romantic' : 'outline'}
                    size="sm"
                    onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                    className="rounded-full px-4"
                  >
                    <Tag className="w-3 h-3 mr-1" />
                    {tag}
                  </Button>
                ))}
              </div>
            )}
          </div>

          <div className="p-6">
            {/* Toolbar: summary + view toggles + actions */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
              <div className="flex items-center gap-4">
                <div className="text-sm text-muted-foreground">Showing</div>
                <div className="bg-rose-50 rounded-full px-3 py-1 text-rose-700 font-semibold">{filteredMemories.length} memories</div>
                {favoriteMemories.length > 0 && <div className="text-sm text-muted-foreground">· {favoriteMemories.length} favorites</div>}
              </div>

              <div className="flex items-center gap-3">
                <Button variant="romantic" onClick={() => setShowCreateModal(true)} className="rounded-full">Add Memory</Button>
              </div>
            </div>

            {/* Tabs: All / Favorites */}
            <Tabs defaultValue="all" className="w-full">
              <TabsList className="flex rounded-xl bg-rose-50 p-1 gap-2 max-w-md mb-6">
                <TabsTrigger value="all" className="flex-1 data-[state=active]:bg-white data-[state=active]:shadow-sm rounded-lg py-2 px-3 text-sm font-semibold text-rose-600">
                  <Calendar className="inline w-4 h-4 mr-2" /> All <span className="ml-2 inline-block bg-rose-100 text-rose-600 rounded-full px-2 py-0.5 text-xs font-bold">{filteredMemories.length}</span>
                </TabsTrigger>
                <TabsTrigger value="favorites" className="flex-1 data-[state=active]:bg-white data-[state=active]:shadow-sm rounded-lg py-2 px-3 text-sm font-semibold text-rose-600">
                  <Heart className="inline w-4 h-4 mr-2" /> Favorites <span className="ml-2 inline-block bg-rose-100 text-rose-600 rounded-full px-2 py-0.5 text-xs font-bold">{favoriteMemories.length}</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="all">
                {filteredMemories.length === 0 ? (
                  <Card className="bg-white border border-rose-50 shadow-sm">
                    <CardContent className="p-10 text-center">
                      <Calendar className="w-16 h-16 text-rose-200 mx-auto mb-4" />
                      <h3 className="text-2xl font-bold mb-2 text-rose-600">No memories found</h3>
                      <p className="text-muted-foreground mb-6">Start by adding a memory or try clearing filters.</p>
                      <Button onClick={() => setShowCreateModal(true)} variant="romantic" className="px-6 py-3 rounded-full">
                        <Plus className="w-4 h-4 mr-2" /> Add your first memory
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  viewMode === 'grid' ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 xl:gap-4">
                      {filteredMemories.map(memory => (
                        <MemoryCard key={memory.id} memory={memory} viewMode="grid" />
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredMemories.map(memory => (
                        <MemoryCard key={memory.id} memory={memory} viewMode="list" />
                      ))}
                    </div>
                  )
                )}
              </TabsContent>

              <TabsContent value="favorites">
                {favoriteMemories.length === 0 ? (
                  <Card className="bg-white border border-rose-50 shadow-sm">
                    <CardContent className="p-10 text-center">
                      <Heart className="w-16 h-16 text-rose-200 mx-auto mb-4" />
                      <h3 className="text-2xl font-bold mb-2 text-rose-600">No favorites yet</h3>
                      <p className="text-muted-foreground">Tap the heart icon on a memory to mark it as a favorite.</p>
                    </CardContent>
                  </Card>
                ) : (
                  viewMode === 'grid' ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 xl:gap-4">
                      {favoriteMemories.map(memory => (
                        <MemoryCard key={memory.id} memory={memory} viewMode="grid" />
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {favoriteMemories.map(memory => (
                        <MemoryCard key={memory.id} memory={memory} viewMode="list" />
                      ))}
                    </div>
                  )
                )}
              </TabsContent>
            </Tabs>
          </div>
  </SectionCard>
          </div>
        </div>

        <div className="mx-auto max-w-4xl">
        {/* Mood Tracker Section */}
        {user && partnerId && (
          <div className="mb-10">
            <Card className="bg-gradient-to-br from-rose-50 via-white to-pink-50 border-0 shadow-xl rounded-2xl overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-rose-100 to-pink-100 pb-4">
                <div className="flex items-center gap-3">
                  <span className="bg-rose-200 text-rose-700 rounded-full p-3 shadow-sm">
                    <Heart className="w-6 h-6" />
                  </span>
                  <div>
                    <CardTitle className="font-serif text-2xl font-bold text-rose-700">Daily Mood Tracker</CardTitle>
                    <p className="text-rose-600 text-sm font-medium mt-1">Share your feelings and connect with your partner</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-6">
                <MoodTracker userId={user.id} partnerId={partnerId} />
              </CardContent>
            </Card>
          </div>
        )}

        {/* Cycle Tracker */}
        {user && (
          <div className="mb-10">
            <CycleTrackerCard />
          </div>
        )}

        {/* Goals List */}
  <div className="mt-14" id="goals">
          <SectionCard
            title="Your Shared Goals & Bucket List"
            subtitle="Track dreams you build together"
            icon={<Plus className="w-6 h-6" />}
            padded
          >
            <GoalsList />
          </SectionCard>
  </div>

        {/* Important Dates */}
  <div className="mt-14" id="dates">
          <SectionCard
            title="Important Dates & Anniversaries"
            subtitle="Never miss a special moment"
            icon={<Calendar className="w-6 h-6" />}
            padded
          >
            <ImportantDates />
          </SectionCard>
  </div>

        {/* Albums Section */}
  <section id="albums" className="mt-14">
          <SectionCard
            title="Photo Albums"
            subtitle="Organize and revisit your journey together"
            icon={<Grid className="w-6 h-6" />}
            actions={
              <div className="flex flex-wrap gap-3">
                <Button variant="outline" onClick={() => setShowAlbumBrowser(true)} className="rounded-full px-6">
                  <Grid className="w-4 h-4 mr-2" /> Manage
                </Button>
                <Button variant="romantic" onClick={() => setShowAlbumBrowser(true)} className="rounded-full px-6">
                  + Add / View All
                </Button>
              </div>
            }
            padded
          >
            <AlbumsList cardStyle="carousel" />
          </SectionCard>
          {showAlbumBrowser && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-2 sm:px-4">
              <div className="bg-white/95 border border-rose-100 rounded-xl sm:rounded-2xl shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden overflow-x-hidden relative">
                <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b bg-gradient-to-r from-rose-50 to-pink-50">
                  <h3 className="font-semibold text-rose-600 flex items-center gap-2 text-sm sm:text-base"><Grid className="w-4 h-4" /> All Albums</h3>
                  <Button size="icon" variant="ghost" onClick={() => setShowAlbumBrowser(false)} className="hover:rotate-90 transition h-8 w-8">
                    ✕
                  </Button>
                </div>
                <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6" role="dialog" aria-label="Album browser">
                  <AlbumBrowser />
                </div>
              </div>
            </div>
          )}
  </section>


        {/* Shared Calendar */}
  <div className="mt-14" id="calendar">
          <SectionCard
            title="Shared Calendar"
            subtitle="Plan and view milestones together"
            icon={<Calendar className="w-6 h-6" />}
            padded
          >
            <SharedCalendar />
          </SectionCard>
  </div>

        {/* Date Ideas Generator */}
        <DateIdeasWidget />

        {/* Love Language Quiz */}
        <div className="mt-14" id="love-language-quiz">
          <LoveLanguageQuiz />
        </div>

        {/* Partner's Quiz Results */}
        <div className="mt-8" id="partner-quiz-results">
          <PartnerQuizResults />
        </div>

        </div>

        {/* Consolidated Quick Actions */}
        <QuickActionsFab
          onAddMemory={() => setShowCreateModal(true)}
          onOpenChat={() => setShowChat(true)}
          onSetupProfile={() => setShowProfileSetup(true)}
          showProfileSetupAction={!partnerId || !profile?.display_name}
          unreadCount={unreadCount}
          partnerTyping={partnerTyping}
        />

        {/* Enhanced Chat Side Panel */}
    {!showChat && (
          <ChatLauncher
            onOpenChat={() => {
              setShowChat(true);
              if (!chatOpenedOnce) {
                setChatOpenedOnce(true);
                try { localStorage.setItem('chatOpenedOnce', '1'); } catch { /* storage blocked: not worth interrupting for */ }
              }
            }}
            highlight={!chatOpenedOnce}
      unreadCount={unreadCount}
      partnerTyping={partnerTyping}
      isOnline={isOnline}
          />
        )}
        {showChat && (
          <>
            {/* Overlay */}
            <div
              className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm transition-opacity animate-fade-in"
              aria-label="Close chat"
              tabIndex={-1}
              onClick={() => setShowChat(false)}
            />
            {/* Side Panel */}
            <ChatSidePanel
              open={showChat}
              onClose={() => setShowChat(false)}
              partnerId={partnerId}
              setShowProfileSetup={setShowProfileSetup}
            />
          </>
        )}

      </div>

      {/* Modals */}
      <CreateMemoryModal 
        open={showCreateModal} 
        onOpenChange={setShowCreateModal} 
      />
      <ProfileSetup 
        open={showProfileSetup} 
        onOpenChange={setShowProfileSetup} 
      />
    </div>
  );
};

export default Dashboard;