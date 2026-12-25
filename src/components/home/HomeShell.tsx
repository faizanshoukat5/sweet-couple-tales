import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Heart, LayoutGrid, Maximize2, Minimize2, Plus, Home, User, X } from 'lucide-react';
import { ChatLogo } from '@/components/ChatLogo';
import CreateMemoryModal from '@/components/CreateMemoryModal';
import ProfileSetup from '@/components/ProfileSetup';
import CoupleChat from '@/components/CoupleChat';
import { ChatSkeleton } from '@/components/ChatSkeleton';
import DashboardBackground from '@/components/DashboardBackground';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { usePresenceText } from '@/hooks/usePresenceText';
import { useHome } from './HomeContext';
import { HOME_PATH } from './FeatureHeader';
import { ChatCouple } from './ChatCouple';
import { ChatFab } from './ChatFab';
import { CustomizeSheet } from './CustomizeSheet';
import { NotificationPrompt } from './NotificationPrompt';
import './chatFab.css';

/** Phone navigation: five big targets at the thumb. Hidden from tablet width up, where the page header carries Add memory and the Chat button floats. */
function BottomNav() {
  const { pathname } = useLocation();
  const { chat, chatOpen, setChatOpen, setAddMemoryOpen } = useHome();

  const onHome = pathname === HOME_PATH || pathname === `${HOME_PATH}/`;
  const onMemories = pathname.startsWith(`${HOME_PATH}/memories`);
  const onExplore = !onHome && !onMemories;

  const item = (active: boolean) =>
    cn(
      'flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors',
      active ? 'text-primary' : 'text-muted-foreground'
    );

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-card/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-12px_rgb(122_40_66/0.25)] backdrop-blur md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 items-center">
        <Link to={HOME_PATH} className={item(onHome)} aria-current={onHome ? 'page' : undefined}>
          <Home className="h-6 w-6" /> Home
        </Link>
        <Link to={`${HOME_PATH}/memories`} className={item(onMemories)} aria-current={onMemories ? 'page' : undefined}>
          <Heart className="h-6 w-6" /> Memories
        </Link>
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setAddMemoryOpen(true)}
            aria-label="Add a memory"
            className="-mt-7 grid h-14 w-14 place-items-center rounded-full bg-gradient-romantic text-white shadow-romantic ring-4 ring-card transition active:scale-95"
          >
            <Plus className="h-7 w-7" />
          </button>
        </div>
        <button type="button" onClick={() => setChatOpen(true)} className={cn(item(chatOpen), 'relative')} aria-label={chat.unreadCount ? `Chat, ${chat.unreadCount} unread` : 'Chat'}>
          {/* the two of them peek over the bar above Chat */}
          <ChatCouple headsOnly className="pointer-events-none absolute -top-[21px] left-1/2 h-6 w-12 -translate-x-1/2" />
          <span className="relative">
            <span className="chat-nav-icon" data-unread={chat.unreadCount > 0}><ChatLogo title="" className="h-6 w-auto" /></span>
            {chat.unreadCount > 0 && (
              <span className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                {chat.unreadCount > 9 ? '9+' : chat.unreadCount}
              </span>
            )}
          </span>
          Chat
        </button>
        <Link to={`${HOME_PATH}/explore`} className={item(onExplore)} aria-current={onExplore ? 'page' : undefined}>
          <LayoutGrid className="h-6 w-6" /> Explore
        </Link>
      </div>
    </nav>
  );
}

/**
 * The chat. It opens as a bar on the right-hand side (the page stays usable next to it and, on a wide screen, makes
 * room for it); the expand button makes it full screen and the same button brings the bar back. On a phone the bar
 * already fills the screen, so there is no expand button. Escape leaves full screen first, then closes.
 */
function ChatPanel() {
  const { chatOpen, setChatOpen, chatExpanded, setChatExpanded, partnerId, partnerLookupDone, partnerName, chat, setProfileOpen, startMemoryFromChatPhoto } = useHome();
  const presence = usePresenceText(chat);

  return (
    <DialogPrimitive.Root open={chatOpen} onOpenChange={setChatOpen} modal={false}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          data-chat-panel
          data-expanded={chatExpanded}
          // a docked chat stays open while you use the page next to it: only its own buttons (or Escape) close it
          onInteractOutside={e => e.preventDefault()}
          onEscapeKeyDown={e => {
            if (chatExpanded) { e.preventDefault(); setChatExpanded(false); }
          }}
          className={cn(
            'fixed inset-y-0 right-0 z-50 flex h-[100dvh] w-full flex-col border-l border-border bg-background shadow-[-18px_0_40px_-24px_rgb(74_35_48/0.5)] outline-none',
            'transition-[width] duration-300 ease-out sm:w-[400px]',
            'data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=open]:duration-300',
            'data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=closed]:duration-200',
            chatExpanded && 'sm:w-screen'
          )}
        >
          <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-3 sm:px-5">
            <ChatLogo title="" className="h-10 w-auto shrink-0" />
            <div className="min-w-0 flex-1">
              <DialogPrimitive.Title className="truncate font-serif text-lg font-bold leading-tight text-foreground">
                {partnerName ? `Chat with ${partnerName}` : 'Chat'}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="truncate text-xs text-muted-foreground">
                {partnerId ? (presence === 'Online' ? 'online now' : presence.startsWith('last seen') ? presence : presence.toLowerCase()) : 'Your private chat with your partner'}
              </DialogPrimitive.Description>
            </div>
            <button
              type="button"
              onClick={() => setChatExpanded(!chatExpanded)}
              data-chat-expand
              aria-pressed={chatExpanded}
              aria-label={chatExpanded ? 'Back to the side bar' : 'Full screen'}
              title={chatExpanded ? 'Back to the side bar' : 'Full screen'}
              className="hidden h-10 w-10 shrink-0 place-items-center rounded-full text-foreground transition hover:bg-accent active:scale-95 sm:grid"
            >
              {chatExpanded ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
            </button>
            <DialogPrimitive.Close
              data-chat-close
              aria-label="Close chat"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-foreground transition hover:bg-accent active:scale-95"
            >
              <X className="h-5 w-5" />
            </DialogPrimitive.Close>
          </header>

          {/* the chat fills the whole panel (side bar or full screen): its own card border and corners would only leave a frame around it */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden [&_.couple-chat]:rounded-none [&_.couple-chat]:border-0 [&_.couple-chat]:shadow-none">
            {!partnerLookupDone ? (
              // the first look-up is still running (a moment after the page opens): the same placeholder the chat uses
              <div className="flex min-h-0 flex-1 flex-col px-4 py-4"><ChatSkeleton /></div>
            ) : !partnerId ? (
              <div className="m-auto flex max-w-xs flex-col items-center gap-4 px-6 text-center">
                <Heart className="h-14 w-14 text-muted-foreground" />
                <div>
                  <h3 className="text-lg font-semibold">No partner connected yet</h3>
                  <p className="mt-1 text-muted-foreground">Connect your partner and you can message each other right here.</p>
                </div>
                <Button variant="romantic" className="h-11 rounded-full px-6" onClick={() => { setChatOpen(false); setProfileOpen(true); }}>
                  <User className="h-4 w-4" /> Connect your partner
                </Button>
              </div>
            ) : (
              // the chat's own Back arrow (phones) closes the chat and shows the dashboard again
              <CoupleChat partnerId={partnerId} onBack={() => setChatOpen(false)} onSaveToMemories={(url, name) => { void startMemoryFromChatPhoto(url, name); }} />
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Page frame for the new home: sunset theme, background, content column, phone nav and the overlays. */
export function HomeShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { addMemoryOpen, setAddMemoryOpen, memoryDraft, clearMemoryDraft, profileOpen, setProfileOpen, chatOpen, chatExpanded } = useHome();

  // dialogs, drawers and toasts render in a portal on <body>, so the theme class has to be there too
  useEffect(() => {
    document.body.classList.add('theme-sunset');
    return () => document.body.classList.remove('theme-sunset');
  }, []);

  // every page starts at the top
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <div
      data-home-shell
      // on a wide screen the docked chat takes its 400px and the page re-centres in what is left
      className={cn('theme-sunset relative min-h-screen bg-background text-foreground transition-[padding] duration-300', chatOpen && !chatExpanded && 'lg:pr-[400px]')}
    >
      <DashboardBackground />
      <main className="relative z-10 mx-auto w-full max-w-5xl px-4 pb-32 pt-5 sm:px-6 md:pt-8">{children}</main>
      <BottomNav />
      <ChatFab />
      <ChatPanel />
      <NotificationPrompt />
      <CustomizeSheet />
      <CreateMemoryModal open={addMemoryOpen} onOpenChange={o => { setAddMemoryOpen(o); if (!o) clearMemoryDraft(); }} draft={memoryDraft} />
      <ProfileSetup open={profileOpen} onOpenChange={setProfileOpen} />
    </div>
  );
}
