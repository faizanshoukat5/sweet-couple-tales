import * as React from "react";
import { useEffect, useLayoutEffect, useState, useRef, useCallback, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useChatLive } from "@/lib/chatLive";
import { pingPartner } from "@/lib/pushClient";
import { confirmSent, isPending, mergeFetched, recentIds, sortMessages } from "@/lib/chatOrder";
import { usePresenceText } from "@/hooks/usePresenceText";
import { TICK_LABEL, newestMoment, tickState, type TickState } from "@/lib/messageStatus";
import { useAuth } from "@/hooks/useAuth";
import { useMobile } from "@/hooks/useMobile";
import { useChatPeople } from "@/hooks/useChatPeople";
import type { ChatPerson } from "@/lib/chatPeople";
import { PersonAvatar } from "@/components/home/bits";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Heart,
  Send,
  Check,
  CheckCheck,
  Clock,
  Smile,
  Paperclip,
  Mic,
  MoreVertical,
  ArrowLeft,
  Bell,
  BellOff,
  ChevronDown,
  X,
  Image as ImageIcon,
  FileText,
  Download,
  Reply,
  ImagePlus,
} from "lucide-react";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { QUICK_REACTIONS, useMessageReactions, type ReactionGroup } from "@/hooks/useMessageReactions";
import { useSwipeReply } from "./useSwipeReply";
import { chatDayKey, chatDayLabel, chatTime } from "@/lib/chatDates";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { useToast } from "@/hooks/use-toast";
import { AttachmentUpload } from "./AttachmentUpload";
import { VoiceRecorder } from "./VoiceRecorder";
import { VoicePlayer } from "./VoicePlayer";
import ImageLightbox from "./ImageLightbox";
import { uploadVoiceMessage } from "@/utils/uploadVoiceMessage";
import { cachedConversation, cachedSignedUrl, chatViewers, fetchConversation, rememberConversation, resolveSignedUrl } from "@/lib/chatCache";
import { ChatSkeleton } from "./ChatSkeleton";
import { chatHaptics } from "@/utils/hapticFeedback";
import { cn } from "@/lib/utils";
import "./CoupleChat.css";

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────
interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  timestamp: string;
  is_read?: boolean;
  delivered_at?: string | null;
  read_at?: string | null;
  reply_to?: string | null;
  attachment_url?: string | null;
  attachment_type?: string | null;
  attachment_name?: string | null;
  attachment_filename?: string | null;
  attachment_size?: number | null;
  voice_duration?: number | null;
}

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────
const isValidUUID = (id: string | null | undefined): id is string =>
  typeof id === "string" &&
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
    id
  );

// the id of a message that is still waiting to be saved: unique even when several are made within one millisecond
let tempCounter = 0;
const newTempId = () => `temp-${Date.now()}-${++tempCounter}`;

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

// Hook to resolve storage paths to signed URLs. A link that was already made (by the background prefetch, or the last time
// this chat was open) is used on the very first render, so photos are there the moment the chat opens.
const useSignedUrl = (raw?: string | null) => {
  const [url, setUrl] = useState<string | null>(() => cachedSignedUrl(raw));
  useEffect(() => {
    if (!raw) {
      setUrl(null);
      return;
    }
    const have = cachedSignedUrl(raw);
    if (have) {
      setUrl(have);
      return;
    }
    let cancelled = false;
    resolveSignedUrl(raw)
      .then((signedUrl) => { if (!cancelled) setUrl(signedUrl); })
      .catch((err) => {
        console.error('[useSignedUrl] Failed to get signed URL:', err);
        if (!cancelled) setUrl(null);
      });
    return () => { cancelled = true; };
  }, [raw]);
  return url;
};

// ─────────────────────────────────────────────────────────────
// Attachment display inside a message bubble
// ─────────────────────────────────────────────────────────────
interface MessageAttachmentProps {
  msg: Message;
  isOwn: boolean;
  /** told the working link of the attachment once it is ready (the bubble keeps it for "View photo") */
  onResolved?: (url: string) => void;
}

const MessageAttachment: React.FC<MessageAttachmentProps> = ({
  msg,
  isOwn,
  onResolved,
}) => {
  const signedUrl = useSignedUrl(msg.attachment_url);
  useEffect(() => {
    if (signedUrl) onResolved?.(signedUrl);
  }, [signedUrl, onResolved]);
  if (!msg.attachment_url) return null;
  const urlToUse = signedUrl ?? "";

  if (!signedUrl && !msg.attachment_url.startsWith("http")) {
    return (
      <div className="text-xs text-muted-foreground mb-2 flex items-center gap-2">
        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
        Loading attachment…
      </div>
    );
  }

  if (msg.attachment_type === "image") {
    return (
      // tapping the picture opens the message's menu like any other message ("View photo" is its first option)
      <div className="mb-2 relative overflow-hidden rounded-lg">
        <img
          src={urlToUse}
          alt="attachment"
          className="max-w-[220px] max-h-[280px] rounded-lg object-cover"
          loading="lazy"
        />
      </div>
    );
  }

  if (msg.attachment_type === "voice") {
    return (
      <div className="mb-2">
        <VoicePlayer
          audioUrl={urlToUse}
          duration={msg.voice_duration || 0}
          isOwn={isOwn}
        />
      </div>
    );
  }

  // Generic file attachment with better styling
  return (
    <a
      href={urlToUse}
      target="_blank"
      rel="noreferrer"
      className={cn(
        "flex items-center gap-3 p-3 rounded-lg mb-2 transition-colors",
        isOwn
          ? "bg-primary-foreground/10 hover:bg-primary-foreground/20"
          : "bg-muted hover:bg-muted/80"
      )}
    >
      <div
        className={cn(
          "w-10 h-10 rounded-lg flex items-center justify-center",
          isOwn ? "bg-primary-foreground/20" : "bg-primary/10"
        )}
      >
        <FileText className={cn("w-5 h-5", isOwn ? "text-primary-foreground" : "text-primary")} />
      </div>
      <div className="flex-1 min-w-0">
        <p className={cn("text-sm font-medium truncate", isOwn ? "text-primary-foreground" : "text-foreground")}>
          {msg.attachment_filename || msg.attachment_name || "Attachment"}
        </p>
        {msg.attachment_size && (
          <p className={cn("text-xs", isOwn ? "text-primary-foreground/70" : "text-muted-foreground")}>
            {formatFileSize(msg.attachment_size)}
          </p>
        )}
      </div>
      <Download className={cn("w-4 h-4", isOwn ? "text-primary-foreground/70" : "text-muted-foreground")} />
    </a>
  );
};

// ─────────────────────────────────────────────────────────────
// The ticks under your own messages: clock (sending), one grey tick (sent), two grey (delivered), two BLUE (read)
// ─────────────────────────────────────────────────────────────
const Ticks: React.FC<{ state: TickState }> = ({ state }) => {
  // a message that is already read when it is first drawn (the history) stays calm; one that changes while you watch pops
  const firstState = useRef(state);
  const changed = firstState.current !== state;
  const Icon = state === "sending" ? Clock : state === "sent" ? Check : CheckCheck;
  return (
    <span
      // a new key per state: the icon is replaced, so the pop plays once for each change
      key={state}
      data-tick={state}
      role="img"
      aria-label={TICK_LABEL[state]}
      title={TICK_LABEL[state]}
      className={cn(
        "chat-tick inline-flex shrink-0",
        changed && "chat-tick--changed",
        // blue on the rose bubble: bright enough to read as "blue" at a glance, light enough to keep its contrast
        state === "read" ? "text-[#5CCBFF] drop-shadow-[0_0_1px_rgba(0,0,0,0.35)]" : "text-primary-foreground/65"
      )}
    >
      <Icon className={cn("h-4 w-4", state === "read" ? "[stroke-width:2.75]" : "[stroke-width:2.25]")} />
    </span>
  );
};

// ─────────────────────────────────────────────────────────────
// Single message bubble
// ─────────────────────────────────────────────────────────────
interface MessageBubbleProps {
  msg: Message;
  isOwn: boolean;
  /** the ticks under your own message (left out for your partner's) */
  tick?: TickState;
  onReply: () => void;
  /** the message was slid sideways: reply, ready to type */
  onSwipeReply: () => void;
  replyPreview?: Message | null;
  userId?: string;
  onImageClick?: (url: string) => void;
  /** every emoji people reacted with on this message, and the one you used */
  reactions?: ReactionGroup[];
  myReaction?: string | null;
  onReact: (emoji: string) => void;
  /** photos only: start a memory from this picture (left out where it is not available) */
  onSaveToMemories?: (rawUrl: string, filename: string) => void;
  /** the picture shown next to this message: its sender's profile picture */
  avatar: ChatPerson;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({
  msg,
  isOwn,
  avatar,
  tick = "sent",
  onReply,
  onSwipeReply,
  replyPreview,
  userId,
  onImageClick,
  reactions = [],
  myReaction = null,
  onReact,
  onSaveToMemories,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  // the emoji choices stay out of sight until you pick "React" in the menu
  const [picking, setPicking] = useState(false);
  const bubbleRef = useRef<HTMLDivElement>(null);
  // the picture's working link, reported by MessageAttachment, for "View photo"
  const imageUrl = useRef<string | null>(null);
  const rememberImageUrl = useCallback((url: string) => { imageUrl.current = url; }, []);

  const pending = isPending(msg);
  const swipe = useSwipeReply(isOwn, !pending && !menuOpen, onSwipeReply);
  const canSavePhoto = msg.attachment_type === "image" && !!msg.attachment_url && !!onSaveToMemories;
  const canViewPhoto = msg.attachment_type === "image" && !!msg.attachment_url && !!onImageClick;

  const openMenu = () => {
    if (pending) return;
    setPicking(false);
    setMenuOpen(true);
  };
  // Tap (or click) the message itself to react or reply. A tap on a button, link, field or player inside it does that
  // thing instead, and so does dragging to select some text.
  const onBubbleClick = (e: React.MouseEvent) => {
    if (pending || swipe.justSwiped()) return;
    if ((e.target as HTMLElement).closest("button, a, input, textarea, audio, video, [data-no-menu]")) return;
    if (window.getSelection()?.toString()) return;
    if (menuOpen) close();
    else openMenu();
  };

  const close = () => { setMenuOpen(false); setPicking(false); };
  const menuItem =
    "flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[15px] font-semibold text-foreground transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none";

  return (
    <div
      ref={swipe.rowRef}
      {...swipe.handlers}
      data-message-id={msg.id}
      className={cn(
        "group relative flex items-end gap-2 [touch-action:pan-y_pinch-zoom]",
        reactions.length > 0 ? "mb-6" : "mb-3",
        isOwn ? "justify-end" : "justify-start"
      )}
    >
      {/* the arrow that comes in while the message is slid */}
      {swipe.side && (
        <span
          aria-hidden
          data-swipe-arrow={swipe.armed ? "ready" : "pulling"}
          className={cn(
            "absolute top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full transition",
            swipe.side === 1 ? "-left-9" : "-right-9",
            swipe.armed ? "scale-110 bg-primary text-primary-foreground" : "bg-accent text-primary opacity-70"
          )}
        >
          <Reply className="h-4 w-4" />
        </span>
      )}

      {/* Avatar (partner only): their profile picture, or the one you chose for them */}
      {!isOwn && (
        <PersonAvatar url={avatar.url} emoji={avatar.emoji} name={avatar.name} className="h-8 w-8 shrink-0 text-base" />
      )}

      <Popover open={menuOpen} onOpenChange={(o) => (o ? openMenu() : close())}>
        <PopoverAnchor asChild>
          <div
            ref={bubbleRef}
            data-message-bubble
            data-menu-open={menuOpen || undefined}
            onClick={onBubbleClick}
            onContextMenu={(e) => { if (pending) return; e.preventDefault(); if (!swipe.justSwiped()) openMenu(); }}
            className={cn(
              // on a full-screen chat 75% of the screen would be a very long line: cap it at a comfortable reading width
              "message-bubble max-w-[75%] sm:max-w-[min(75%,40rem)] rounded-2xl px-4 py-2 relative",
              "shadow-sm cursor-pointer touch-manipulation hover:shadow-md",
              menuOpen && "ring-2 ring-primary/50",
              isOwn
                ? "bg-primary text-primary-foreground rounded-br-md"
                : "bg-card border border-border/50 rounded-bl-md"
            )}
          >
            {/* Reply preview */}
            {replyPreview && (
              <div
                className={cn(
                  "text-xs mb-2 p-2 rounded-lg border-l-2",
                  isOwn
                    ? "bg-primary-foreground/10 border-primary-foreground/40 text-primary-foreground/80"
                    : "bg-muted border-primary text-muted-foreground"
                )}
              >
                <span className="font-medium">
                  {replyPreview.sender_id === userId ? "You" : "Partner"}:
                </span>{" "}
                {replyPreview.content.slice(0, 50)}
                {replyPreview.content.length > 50 && "…"}
              </div>
            )}

            {/* Attachment */}
            <MessageAttachment msg={msg} isOwn={isOwn} onResolved={rememberImageUrl} />

            {/* Text */}
            {msg.content && !msg.content.startsWith("🎤") && (
              <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
            )}

            {/* Time + status */}
            <div
              className={cn(
                "flex items-center gap-1 mt-1",
                isOwn ? "justify-end" : "justify-start"
              )}
            >
              <span
                className={cn(
                  "text-[10px]",
                  isOwn ? "text-primary-foreground/70" : "text-muted-foreground"
                )}
              >
                {chatTime(msg.timestamp)}
              </span>
              {isOwn && <Ticks state={pending ? "sending" : tick} />}
            </div>

            {/* Reactions, tucked over the bubble's bottom edge */}
            {reactions.length > 0 && (
              <div
                className={cn("absolute -bottom-3.5 z-10 flex gap-1", isOwn ? "right-2" : "left-2")}
                data-reactions
              >
                {reactions.map((g) => (
                  <button
                    key={g.emoji}
                    type="button"
                    onClick={() => onReact(g.emoji)}
                    aria-pressed={g.mine}
                    aria-label={`${g.emoji}${g.count > 1 ? ` ${g.count}` : ""}${g.mine ? ", yours. Tap to take it back" : ""}`}
                    className={cn(
                      "inline-flex h-6 min-w-6 items-center justify-center gap-0.5 rounded-full border px-1.5 text-xs leading-none text-foreground shadow-sm transition active:scale-90",
                      g.mine ? "border-primary bg-accent" : "border-border bg-card"
                    )}
                    data-reaction={g.emoji}
                  >
                    <span aria-hidden>{g.emoji}</span>
                    {g.count > 1 && <span className="text-[10px] font-semibold">{g.count}</span>}
                  </button>
                ))}
              </div>
            )}

          </div>
        </PopoverAnchor>

        {/* The message menu: React (opens the emojis), Reply, view or save a photo */}
        <PopoverContent
          side="top"
          align={isOwn ? "end" : "start"}
          sideOffset={6}
          collisionPadding={8}
          // tapping the message again is handled by the message itself (it closes the menu), so it must not also count as tapping away
          onInteractOutside={(e) => { if (bubbleRef.current?.contains(e.target as Node)) e.preventDefault(); }}
          className={cn("rounded-2xl p-1.5", picking ? "w-[min(19rem,calc(100vw-1.5rem))]" : "w-[min(15rem,calc(100vw-1.5rem))]")}
          data-message-menu
        >
          {picking ? (
            // the emoji choices: only here, after tapping React
            <div data-react-picker>
              <button
                type="button"
                onClick={() => setPicking(false)}
                aria-label="Back to the message options"
                className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent"
                data-react-back
              >
                <ArrowLeft className="h-4 w-4" /> React with
              </button>
              <div className="flex items-center justify-between gap-0.5 px-0.5 pt-0.5" role="group" aria-label="React">
                {QUICK_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => { onReact(emoji); close(); }}
                    aria-pressed={myReaction === emoji}
                    aria-label={`React ${emoji}`}
                    className={cn(
                      "grid h-11 w-11 place-items-center rounded-full text-2xl transition hover:scale-110 hover:bg-accent active:scale-95",
                      myReaction === emoji && "bg-accent ring-2 ring-primary/40"
                    )}
                    data-react={emoji}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          ) : (
          <div role="menu" aria-label="Message options">
            <button type="button" role="menuitem" className={menuItem} onClick={() => setPicking(true)} data-menu-react>
              <Smile className="h-5 w-5 text-muted-foreground" /> React
              {myReaction && <span className="ml-auto text-lg leading-none" aria-label={`Your reaction: ${myReaction}`}>{myReaction}</span>}
            </button>
            {canViewPhoto && (
              <button
                type="button"
                role="menuitem"
                className={menuItem}
                onClick={() => { close(); if (imageUrl.current) onImageClick!(imageUrl.current); }}
                data-menu-view-photo
              >
                <ImageIcon className="h-5 w-5 text-muted-foreground" /> View photo
              </button>
            )}
            <button type="button" role="menuitem" className={menuItem} onClick={() => { close(); onReply(); }} data-menu-reply>
              <Reply className="h-5 w-5 text-muted-foreground" /> Reply
            </button>
            {canSavePhoto && (
              <button
                type="button"
                role="menuitem"
                className={menuItem}
                onClick={() => { close(); onSaveToMemories!(msg.attachment_url!, msg.attachment_filename || msg.attachment_name || "photo"); }}
                data-menu-save-photo
              >
                <ImagePlus className="h-5 w-5 text-muted-foreground" /> Save to memories
              </button>
            )}
          </div>
          )}
        </PopoverContent>
      </Popover>

      {/* Own avatar: your profile picture */}
      {isOwn && (
        <PersonAvatar url={avatar.url} emoji={avatar.emoji} name={avatar.name} className="h-8 w-8 shrink-0 text-base" />
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────
// Main Chat Component
// ─────────────────────────────────────────────────────────────
const CoupleChat: React.FC<{
  partnerId: string | null;
  /** what the Back arrow does (phones); defaults to the browser's Back */
  onBack?: () => void;
  /** where a photo's "Save to memories" goes (the option only shows when this is given) */
  onSaveToMemories?: (rawUrl: string, filename: string) => void;
}> = ({ partnerId, onBack, onSaveToMemories }) => {
  const { user } = useAuth();
  // useMobile() returns an object: using it as the flag made the chat "mobile" on every screen, so it always covered
  // the whole page (even when docked as a side bar) and always showed a Back arrow
  const { isMobile } = useMobile();
  const { toast } = useToast();
  const navigate = useNavigate();

  // ─── State ─────────────────────────────────────────────────
  // Start from what the dashboard already fetched in the background (lib/chatCache.ts): the chat then opens with its
  // messages in place, and the check against the database below only adds what is new.
  const startCache = useMemo(
    () => (user?.id && isValidUUID(partnerId) ? cachedConversation<Message>(user.id, partnerId) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const [messages, setMessages] = useState<Message[]>(() => startCache ?? []);
  // false until the first messages are on screen (from the cache or from the database): until then a placeholder is
  // shown, never "No messages yet"
  const [loaded, setLoaded] = useState(() => startCache !== null);
  const [loadFailed, setLoadFailed] = useState(false);
  const loadedRef = useRef(startCache !== null);
  const [newMessage, setNewMessage] = useState("");
  // ids of messages this device saved moments ago: a check that was already on its way can come back without them
  const savedRecently = useRef(new Map<string, number>());
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const isMutedRef = useRef(false);
  isMutedRef.current = isMuted;

  // Online, typing and "the chat changed" all come from the one live connection shared with the dashboard
  // (lib/chatLive.ts), so what this header shows is what the dashboard's green dot shows.
  const live = useChatLive(user?.id, isValidUUID(partnerId) ? partnerId : null);
  const { sendTyping: liveSendTyping, notify: liveNotify, refresh: liveRefresh, announceRead: liveAnnounceRead } = live;
  const partnerTyping = live.partnerTyping;
  const partnerOnline = live.isOnline;
  // a message to a partner who is not on the app also nudges their phone's notification panel (server push, see lib/pushClient.ts)
  const partnerOnlineRef = useRef(partnerOnline);
  partnerOnlineRef.current = partnerOnline;
  const tellPartnersPhone = useCallback(() => { if (!partnerOnlineRef.current) void pingPartner(); }, []);
  // "Online" / "last seen 5 min ago" / "Connecting…": the same line the dashboard shows, kept fresh by itself
  const presence = usePresenceText(live);
  const connectionStatus = live.status;
  const [showEmoji, setShowEmoji] = useState(false);
  const [showAttachments, setShowAttachments] = useState(false);
  const [showVoice, setShowVoice] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [newMessagesPill, setNewMessagesPill] = useState(0);

  // ─── Lightbox state ────────────────────────────────────────
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState("");
  const [lightboxImages, setLightboxImages] = useState<string[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  // ─── Refs ──────────────────────────────────────────────────
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notificationRef = useRef<HTMLAudioElement>(null);

  // Track whether user is near bottom (for auto-scroll decisions)
  const userNearBottom = useRef(true);
  // Track if we've done the initial scroll
  const initialScrollDone = useRef(false);
  const [mounted, setMounted] = useState(false);
  // The pictures next to the messages: yours, and your partner's (or the one you chose for them). Their name for the header.
  const people = useChatPeople(user?.id, isValidUUID(partnerId) ? partnerId : null);
  // how many of my partner's messages are unread (the badge on the scroll-down button)
  const unreadCount = useMemo(
    () => messages.filter((m) => m.sender_id === partnerId && !m.is_read).length,
    [messages, partnerId]
  );

  // ─── Scroll helpers ────────────────────────────────────────
  const scrollToBottom = useCallback((instant = false) => {
    const el = containerRef.current;
    if (!el) return;
    // Use requestAnimationFrame to ensure DOM is painted
    requestAnimationFrame(() => {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: instant ? "auto" : "smooth",
      });
    });
  }, []);

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const wasNearBottom = userNearBottom.current;
    userNearBottom.current = distFromBottom < 80;
    setShowScrollBtn(distFromBottom > 300);
    // Clear new messages pill when user scrolls to bottom
    if (!wasNearBottom && userNearBottom.current) {
      setNewMessagesPill(0);
    }
  }, []);

  // ─── Keyboard goes away when you scroll the messages ──────
  // Like every messenger: drag the conversation with your finger and the phone keyboard slides down, so the whole chat is in view.
  // Only a finger on the list counts (touch events), never the chat scrolling itself (a new message, a photo loading), and a plain
  // tap does nothing (it needs a real drag), so tapping a message still works with the keyboard open.
  const touchStartY = useRef<number | null>(null);
  const onListTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartY.current = e.touches[0]?.clientY ?? null;
  }, []);
  const onListTouchMove = useCallback((e: React.TouchEvent) => {
    const input = inputRef.current;
    if (!input || document.activeElement !== input || touchStartY.current === null) return;
    if (Math.abs((e.touches[0]?.clientY ?? touchStartY.current) - touchStartY.current) > 12) {
      touchStartY.current = null;
      input.blur();
    }
  }, []);

  // ─── Mark messages read ────────────────────────────────────
  // One run at a time; a call that arrives while one is running makes it go round once more afterwards, so a message that
  // arrives mid-save is never left unread.
  const markingRef = useRef(false);
  const markAgainRef = useRef(false);
  const markAsRead = useCallback(async () => {
    if (!user?.id || !isValidUUID(partnerId)) return;
    if (markingRef.current) { markAgainRef.current = true; return; }
    markingRef.current = true;
    try {
      const { data: unread, error: findError } = await supabase
        .from("messages")
        .select("id, timestamp")
        .eq("sender_id", partnerId)
        .eq("receiver_id", user.id)
        // (older rows can have no value at all instead of false)
        .or("is_read.eq.false,is_read.is.null");
      if (findError || !unread || unread.length === 0) return;
      const ids = unread.map((m) => m.id);
      const readAt = new Date().toISOString();
      const { error } = await supabase
        .from("messages")
        .update({ is_read: true, read_at: readAt })
        .in("id", ids);
      if (error) {
        // NOTHING was saved: do not show them as read (nor tell the partner); the next check tries again
        console.warn("[chat] could not mark messages as read", error);
        return;
      }
      setMessages((prev) =>
        prev.map((m) => (ids.includes(m.id) ? { ...m, is_read: true, read_at: readAt } : m))
      );
      // their ticks turn blue right now (a broadcast carrying the moment), and the database change is fetched as the record
      liveAnnounceRead(newestMoment(unread));
      liveNotify();
      liveRefresh(); // and the badge on the dashboard drops to zero
    } finally {
      markingRef.current = false;
      if (markAgainRef.current) {
        markAgainRef.current = false;
        void markAsRead();
      }
    }
  }, [user?.id, partnerId, liveNotify, liveRefresh, liveAnnounceRead]);

  // ─── Typing indicator ──────────────────────────────────────
  const sendTyping = liveSendTyping;

  const handleTypingInput = useCallback(() => {
    sendTyping(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => sendTyping(false), 1500);
  }, [sendTyping]);

  // ─── Sending: ONE line for everything this device sends ────
  // A message is only sent once the one before it has been saved. Sent side by side, two requests can reach the server in
  // either order on a slow connection and the server stamps them in the order they ARRIVE, which showed a quick "Hey",
  // "Alex", "It's been a while" back to front. In one line the order you sent is the order they are saved in, and nothing you
  // type is ever refused while a send is still going (it just waits its turn, shown with the clock tick).
  const sendLine = useRef<Promise<unknown>>(Promise.resolve());
  const enqueueSend = useCallback(<T,>(job: () => Promise<T>): Promise<T> => {
    const run = sendLine.current.then(job);
    sendLine.current = run.catch(() => undefined);
    return run;
  }, []);

  // ─── Send text message ─────────────────────────────────────
  const sendMessage = useCallback(() => {
    const text = newMessage;
    if (!text.trim() || !user?.id || !isValidUUID(partnerId)) return;
    sendTyping(false);
    chatHaptics.messageSent();

    const tempId = newTempId();
    const ts = new Date().toISOString();
    const answering = replyTo;
    const replyId = answering?.id;
    const optimistic: Message = {
      id: tempId,
      sender_id: user.id,
      receiver_id: partnerId,
      content: text,
      timestamp: ts,
      is_read: false,
      delivered_at: ts,
      ...(replyId ? { reply_to: replyId } : {}),
    };

    // on screen at once (last, with a clock tick), and the box is free for the next message
    setMessages((prev) => [...prev, optimistic]);
    setNewMessage("");
    setReplyTo(null);
    setTimeout(() => scrollToBottom(false), 50);
    inputRef.current?.focus();

    void enqueueSend(async () => {
      try {
        const { data, error } = await supabase
          .from("messages")
          .insert({
            sender_id: user.id,
            receiver_id: partnerId,
            content: text,
            // no `timestamp` here: the database stamps it, so the order is the order the server received them in
            // (a phone's own clock can be minutes off, which used to shuffle the chat)
            ...(replyId ? { reply_to: replyId } : {}),
          })
          .select()
          .single();
        if (error) throw error;
        savedRecently.current.set((data as Message).id, Date.now());
        setMessages((prev) => confirmSent(prev, tempId, data as Message));
        liveNotify(); // the other phone shows it right now
        tellPartnersPhone();
      } catch {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        // nothing you typed is thrown away: it goes back into the box (under anything you have typed since)
        setNewMessage((draft) => (draft ? `${draft}\n${text}` : text));
        if (answering) setReplyTo((current) => current ?? answering);
        toast({
          title: "Failed to send",
          description: "Your message is back in the box. Please try again.",
          variant: "destructive",
        });
      }
    });
  }, [
    newMessage,
    user?.id,
    partnerId,
    replyTo,
    sendTyping,
    scrollToBottom,
    enqueueSend,
    liveNotify,
    tellPartnersPhone,
    toast,
  ]);

  // ─── Send attachment ───────────────────────────────────────
  const handleAttachment = useCallback(
    (
      url: string,
      filename: string,
      fileType: string,
      fileSize: number
    ) => {
      if (!user?.id || !isValidUUID(partnerId)) return;
      const tempId = newTempId();
      const ts = new Date().toISOString();
      const opt: Message = {
        id: tempId,
        sender_id: user.id,
        receiver_id: partnerId,
        content: `📎 ${filename}`,
        timestamp: ts,
        is_read: false,
        delivered_at: ts,
        attachment_url: url,
        attachment_type: fileType,
        attachment_filename: filename,
        attachment_size: fileSize,
      };
      setMessages((prev) => [...prev, opt]);
      setShowAttachments(false);
      setTimeout(() => scrollToBottom(false), 50);

      void enqueueSend(async () => {
        try {
          const { data, error } = await supabase
            .from("messages")
            .insert({
              sender_id: user.id,
              receiver_id: partnerId,
              content: opt.content,
              attachment_url: url,
              attachment_type: fileType,
              attachment_name: filename,
              attachment_filename: filename,
              attachment_size: fileSize,
            })
            .select()
            .single();
          if (error) throw error;
          savedRecently.current.set((data as Message).id, Date.now());
          setMessages((prev) => confirmSent(prev, tempId, data as Message));
          liveNotify();
          tellPartnersPhone();
          toast({ title: "File sent" });
        } catch {
          setMessages((prev) => prev.filter((m) => m.id !== tempId));
          toast({
            title: "Upload failed",
            variant: "destructive",
          });
        }
      });
    },
    [user?.id, partnerId, scrollToBottom, enqueueSend, liveNotify, tellPartnersPhone, toast]
  );

  // ─── Send voice ────────────────────────────────────────────
  const handleVoice = useCallback(
    (blob: Blob, duration: number) => {
      if (!user?.id || !isValidUUID(partnerId)) return;
      const tempId = newTempId();
      const ts = new Date().toISOString();
      const opt: Message = {
        id: tempId,
        sender_id: user.id,
        receiver_id: partnerId,
        content: `🎤 Voice (${Math.floor(duration)}s)`,
        timestamp: ts,
        is_read: false,
        delivered_at: ts,
        attachment_type: "voice",
        voice_duration: duration,
      };
      setMessages((prev) => [...prev, opt]);
      setShowVoice(false);
      setTimeout(() => scrollToBottom(false), 50);

      // the recording uploads right away, but its place in the line is taken NOW: a text typed while it uploads is sent after it
      const upload = uploadVoiceMessage(user.id, partnerId, blob).catch(() => null);
      void enqueueSend(async () => {
        try {
          const voiceUrl = await upload;
          if (!voiceUrl) throw new Error("Upload failed");
          const { data, error } = await supabase
            .from("messages")
            .insert({
              sender_id: user.id,
              receiver_id: partnerId,
              content: opt.content,
              attachment_url: voiceUrl,
              attachment_type: "voice",
              voice_duration: duration,
            })
            .select()
            .single();
          if (error) throw error;
          savedRecently.current.set((data as Message).id, Date.now());
          setMessages((prev) => confirmSent(prev, tempId, data as Message));
          liveNotify();
          tellPartnersPhone();
          toast({ title: "Voice sent" });
        } catch {
          setMessages((prev) => prev.filter((m) => m.id !== tempId));
          toast({ title: "Voice upload failed", variant: "destructive" });
        }
      });
    },
    [user?.id, partnerId, scrollToBottom, enqueueSend, liveNotify, tellPartnersPhone, toast]
  );

  // ─── Load the messages, and again whenever the live connection says the chat changed ──
  // (a new message from your partner, a read receipt, or simply the next check a few seconds later)
  const seenIds = useRef<Set<string> | null>(null);
  useEffect(() => { seenIds.current = null; }, [user?.id, partnerId]);

  const loadMessages = useCallback(async (fresh = false) => {
    if (!user?.id || !isValidUUID(partnerId)) return;
    const fetched = await fetchConversation<Message>(user.id, partnerId, fresh);
    if (!fetched) {
      // nothing to show yet and the database did not answer: say so (the next check a few seconds later tries again)
      if (!loadedRef.current) setLoadFailed(true);
      return;
    }
    loadedRef.current = true;
    setLoadFailed(false);
    setLoaded(true);

    // anything from my partner that was not there at the last load is new (the very first load has nothing "new")
    const known = seenIds.current;
    const arrived = known ? fetched.filter((m) => m.sender_id === partnerId && !known.has(m.id)) : [];
    seenIds.current = new Set(fetched.map((m) => m.id));

    const justSaved = recentIds(savedRecently.current);
    setMessages((prev) => mergeFetched(prev, fetched, justSaved));

    if (arrived.length > 0) {
      // "new messages" pill if you are scrolled up, the sound unless muted, and mark them read when you can see them
      if (!userNearBottom.current) setNewMessagesPill((c) => c + arrived.length);
      if (!isMutedRef.current && notificationRef.current) {
        notificationRef.current.currentTime = 0;
        notificationRef.current.play().catch(() => {});
      }
    }
  }, [user?.id, partnerId]);

  // (the first load may share the dashboard's background request; every later one is asked fresh, because it is
  // answering "something changed", and a request that was already on its way would not have it yet)
  useEffect(() => {
    void loadMessages(live.tick > 0);
    // a change came in while you are looking at the chat: mark what is new as read right away, alongside the reload
    // (it asks the database itself, so it does not have to wait for the messages to be on screen first)
    if (live.tick > 0 && document.visibilityState === "visible") void markAsRead();
  }, [loadMessages, markAsRead, live.tick]);

  // Whenever messages from your partner that you have not read are on screen (and you are looking at the chat), mark them
  // read. If saving fails it tries again every few seconds, so a read receipt is never lost for good.
  useEffect(() => {
    if (unreadCount === 0) return;
    const run = () => { if (document.visibilityState === "visible") void markAsRead(); };
    run();
    const retry = window.setInterval(run, 5000);
    return () => window.clearInterval(retry);
  }, [unreadCount, markAsRead]);

  // while this chat is open nobody needs to prefetch it; and what is on screen is what the cache keeps for next time
  useEffect(() => chatViewers.enter(), []);
  useEffect(() => {
    if (!loaded || !user?.id || !isValidUUID(partnerId)) return;
    rememberConversation(user.id, partnerId, messages.filter((m) => !isPending(m)));
  }, [messages, loaded, user?.id, partnerId]);

  // ─── Initial scroll to bottom ──────────────────────────────
  useEffect(() => {
    if (messages.length > 0 && !initialScrollDone.current) {
      initialScrollDone.current = true;
      // Instant scroll on first load
      setTimeout(() => scrollToBottom(true), 0);
    }
  }, [messages.length, scrollToBottom]);

  // The very first time the messages are on screen, jump to the newest one BEFORE the browser paints, so the chat never
  // flashes the oldest messages for a moment.
  const revealed = useRef(false);
  useLayoutEffect(() => {
    if (revealed.current || !loaded) return;
    const el = containerRef.current;
    if (!el) return;
    revealed.current = true;
    el.scrollTop = el.scrollHeight;
  }, [loaded]);

  // The message box is one line high and grows with what you type (up to a few lines, then it scrolls inside), and is one line
  // again once the message is sent.
  useLayoutEffect(() => {
    const box = inputRef.current;
    if (!box) return;
    // empty: exactly one row (measuring would count a placeholder that is wider than a narrow box)
    if (!newMessage) { box.style.height = ""; return; }
    box.style.height = "auto";
    box.style.height = `${box.scrollHeight + (box.offsetHeight - box.clientHeight)}px`;
  }, [newMessage]);

  // Stay on the newest message while the chat gets taller by itself: a photo finishing loading, a reaction appearing, the
  // panel changing size (side bar <-> full screen, the phone keyboard). Without this the last message slid out of view and
  // you had to scroll down. It only follows while you are at the bottom; scroll up to read and it leaves you alone.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let frame = 0;
    const pin = () => {
      if (!userNearBottom.current) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { el.scrollTop = el.scrollHeight; });
    };
    const changes = new MutationObserver(pin);
    changes.observe(el, { childList: true, subtree: true, characterData: true });
    const resizes = new ResizeObserver(pin);
    resizes.observe(el);
    el.addEventListener("load", pin, true); // <img> load events do not bubble: listen while they travel down
    return () => {
      cancelAnimationFrame(frame);
      changes.disconnect();
      resizes.disconnect();
      el.removeEventListener("load", pin, true);
    };
  }, []);

  // Mount animation trigger
  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 20);
    return () => clearTimeout(t);
  }, []);

  // ─── Auto-scroll on new messages (only if near bottom) ─────
  useEffect(() => {
    if (messages.length === 0) return;
    const last = messages[messages.length - 1];
    const isOwn = last?.sender_id === user?.id;
    // Always scroll for own messages; for partner only if near bottom
    if (isOwn || userNearBottom.current) {
      setTimeout(() => scrollToBottom(false), 50);
    }
  }, [messages.length, user?.id, scrollToBottom]);


  // ─── Focus / visibility listeners ──────────────────────────
  useEffect(() => {
    if (!user?.id || !isValidUUID(partnerId)) return;
    const check = () => {
      if (document.visibilityState === "visible" && document.hasFocus()) {
        markAsRead();
      }
    };
    check();
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [user?.id, partnerId, markAsRead]);

  // ─── Reactions ─────────────────────────────────────────────
  const { byMessage: reactionsByMessage, react } = useMessageReactions(
    user?.id,
    isValidUUID(partnerId) ? partnerId : null,
    () =>
      toast({
        title: "Couldn't save your reaction",
        description: "Please try again.",
        variant: "destructive",
      })
  );

  // ─── Reply lookup map ──────────────────────────────────────
  const msgMap = useMemo(() => {
    const map: Record<string, Message> = {};
    messages.forEach((m) => {
      map[m.id] = m;
    });
    return map;
  }, [messages]);

  // ─── All image URLs for gallery navigation ─────────────────
  const allImageUrls = useMemo(() => {
    return messages
      .filter((m) => m.attachment_type === "image" && m.attachment_url)
      .map((m) => m.attachment_url!)
      .filter((url) => url.startsWith("http") || url.length > 0);
  }, [messages]);

  // ─── Handle image click for lightbox ───────────────────────
  const handleImageClick = useCallback(
    (url: string) => {
      setLightboxImage(url);
      setLightboxImages(allImageUrls);
      const idx = allImageUrls.indexOf(url);
      setLightboxIndex(idx >= 0 ? idx : 0);
      setLightboxOpen(true);
    },
    [allImageUrls]
  );

  // ─── No partner selected ───────────────────────────────────
  if (!isValidUUID(partnerId)) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mb-4">
          <Heart className="w-10 h-10 text-primary" />
        </div>
        <h3 className="text-lg font-semibold mb-2">Start a Conversation</h3>
        <p className="text-muted-foreground text-sm max-w-xs">
          Select a partner to begin chatting in your private space.
        </p>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────
  return (
    <div
      className={cn(
        "couple-chat flex flex-col bg-background h-full w-full overflow-hidden",
        isMobile ? "fixed inset-0 z-40" : "rounded-xl border shadow-sm",
        mounted && "chat-mounted"
      )}
    >
      {/* ─── Header ─────────────────────────────────────────── */}
      <header className="flex items-center justify-between px-4 py-3 border-b bg-card/80 backdrop-blur flex-shrink-0">
        <div className="flex items-center gap-3">
          {isMobile && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => (onBack ? onBack() : window.history.back())}
              aria-label="Back to the dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>
          )}
          <div className="relative">
            {/* your partner's own picture: only they can change it */}
            <div data-partner-avatar>
              <PersonAvatar url={people.partner.url} emoji={people.partner.emoji} name={people.partner.name} className="h-10 w-10 text-xl" />
            </div>
            <span
              className={cn(
                "absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-background",
                partnerOnline
                  ? "bg-green-500"
                  : connectionStatus === "connecting"
                  ? "bg-yellow-500 animate-pulse"
                  : "bg-gray-400"
              )}
            />
          </div>
          <div>
            <h2 className="font-semibold text-sm">{people.partnerName}</h2>
            <p className="text-xs text-muted-foreground">
              {partnerTyping ? (
                <span className="text-primary font-medium flex items-center gap-1">
                  typing
                  <span className="flex gap-0.5">
                    <span
                      className="w-1 h-1 bg-primary rounded-full animate-bounce"
                      style={{ animationDelay: "0ms" }}
                    />
                    <span
                      className="w-1 h-1 bg-primary rounded-full animate-bounce"
                      style={{ animationDelay: "150ms" }}
                    />
                    <span
                      className="w-1 h-1 bg-primary rounded-full animate-bounce"
                      style={{ animationDelay: "300ms" }}
                    />
                  </span>
                </span>
              ) : (
                // (while OUR link is not up yet we cannot tell, so it says "Connecting…" and never claims "Offline")
                <span data-chat-presence>{presence}</span>
              )}
            </p>
          </div>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <MoreVertical className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => navigate("/settings")}>
              <ImagePlus className="mr-2 h-4 w-4" />
              Change my picture
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                setIsMuted((m) => !m);
                toast({
                  title: isMuted
                    ? "Notifications unmuted"
                    : "Notifications muted",
                });
              }}
            >
              {isMuted ? (
                <Bell className="mr-2 h-4 w-4" />
              ) : (
                <BellOff className="mr-2 h-4 w-4" />
              )}
              {isMuted ? "Unmute" : "Mute"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {/* ─── Messages area ──────────────────────────────────── */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        onTouchStart={onListTouchStart}
        onTouchMove={onListTouchMove}
        className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-4"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {!loaded ? (
          <ChatSkeleton failed={loadFailed} />
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
            <Heart className="w-12 h-12 mb-4 text-primary/30" />
            <p className="text-sm">No messages yet. Say hello! 💕</p>
          </div>
        ) : (
          messages.map((msg, i) => (
            <React.Fragment key={msg.id}>
              {/* a line between days, so every message only needs its time */}
              {(i === 0 || chatDayKey(messages[i - 1].timestamp) !== chatDayKey(msg.timestamp)) && (
                <div data-chat-day className="mb-3 flex justify-center">
                  <span className="rounded-full border border-border/50 bg-card px-3 py-1 text-[11px] font-semibold text-muted-foreground shadow-sm">
                    {chatDayLabel(msg.timestamp)}
                  </span>
                </div>
              )}
              <MessageBubble
                msg={msg}
                isOwn={msg.sender_id === user?.id}
                tick={msg.sender_id === user?.id ? tickState(msg, live) : undefined}
                onReply={() => setReplyTo(msg)}
                onSwipeReply={() => { setReplyTo(msg); inputRef.current?.focus(); }}
                replyPreview={msg.reply_to ? msgMap[msg.reply_to] : null}
                userId={user?.id}
                onImageClick={handleImageClick}
                reactions={reactionsByMessage[msg.id]?.groups}
                myReaction={reactionsByMessage[msg.id]?.mine ?? null}
                onReact={(emoji) => react(msg.id, emoji)}
                onSaveToMemories={onSaveToMemories}
                avatar={msg.sender_id === user?.id ? people.me : people.partner}
              />
            </React.Fragment>
          ))
        )}

        {/* Typing indicator */}
        {partnerTyping && (
          <div className="flex items-end gap-2 mb-3">
            <PersonAvatar url={people.partner.url} emoji={people.partner.emoji} name={people.partner.name} className="h-8 w-8 shrink-0 text-base" />
            <div className="bg-card border border-border/50 rounded-2xl rounded-bl-md px-4 py-3">
              <div className="flex gap-1">
                <span
                  className="w-2 h-2 bg-primary rounded-full animate-bounce"
                  style={{ animationDelay: "0ms" }}
                />
                <span
                  className="w-2 h-2 bg-primary rounded-full animate-bounce"
                  style={{ animationDelay: "150ms" }}
                />
                <span
                  className="w-2 h-2 bg-primary rounded-full animate-bounce"
                  style={{ animationDelay: "300ms" }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ─── Scroll to bottom FAB ───────────────────────────── */}
      {showScrollBtn && (
        <div className="absolute bottom-24 right-4 z-30">
          <Button
            variant="secondary"
            size="icon"
            className="rounded-full shadow-lg relative"
            onClick={() => {
              scrollToBottom(false);
              markAsRead();
              setNewMessagesPill(0);
            }}
          >
            <ChevronDown className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] flex items-center justify-center font-bold">
                {unreadCount}
              </span>
            )}
          </Button>
        </div>
      )}

      {/* ─── New messages pill (WhatsApp style) ─────────────── */}
      {newMessagesPill > 0 && !userNearBottom.current && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-30">
          <button
            type="button"
            onClick={() => {
              scrollToBottom(false);
              markAsRead();
              setNewMessagesPill(0);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-full shadow-lg text-sm font-medium hover:bg-primary/90 transition-colors animate-fade-in"
          >
            <ChevronDown className="w-4 h-4" />
            {newMessagesPill} new message{newMessagesPill > 1 ? "s" : ""}
          </button>
        </div>
      )}

      {/* ─── Reply preview ──────────────────────────────────── */}
      {replyTo && (
        <div className="px-4 py-2 border-t bg-muted/50 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-1 h-8 bg-primary rounded-full" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">
                Replying to{" "}
                {replyTo.sender_id === user?.id ? "yourself" : "partner"}
              </p>
              <p className="text-sm truncate">{replyTo.content}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => setReplyTo(null)}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}

      {/* ─── Attachments / Voice area ───────────────────────── */}
      <div className={cn("slide-panel overflow-hidden transition-panel border-t bg-muted/30", showAttachments ? "open" : "")}> 
        <div className="px-4 py-3">
          {showAttachments && (
            <AttachmentUpload
              userId={user?.id || ""}
              partnerId={partnerId}
              onAttachmentUpload={handleAttachment}
            />
          )}
        </div>
      </div>
      <div className={cn("slide-panel overflow-hidden transition-panel border-t bg-muted/30", showVoice ? "open" : "")}> 
        <div className="px-4 py-3">
          {showVoice && (
            <VoiceRecorder
              onVoiceMessageSend={handleVoice}
              onCancel={() => setShowVoice(false)}
              isRecording={isRecording}
              setIsRecording={setIsRecording}
            />
          )}
        </div>
      </div>

      {/* ─── Input footer ───────────────────────────────────── */}
      <footer className="border-t bg-card/95 backdrop-blur px-4 py-3 flex-shrink-0">
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
        >
          {/* Emoji */}
          <div className="relative hidden md:block">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              onClick={() => setShowEmoji((v) => !v)}
            >
              <Smile className="w-5 h-5 text-muted-foreground" />
            </Button>
            {showEmoji && (
              <div className="absolute bottom-12 left-0 z-50">
                <EmojiPicker
                  onSelect={(emoji) => {
                    setNewMessage((m) => m + emoji);
                    setShowEmoji(false);
                    inputRef.current?.focus();
                  }}
                  onClose={() => setShowEmoji(false)}
                />
              </div>
            )}
          </div>

          {/* Attachment */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 shrink-0"
            onClick={() => {
              setShowAttachments((v) => !v);
              setShowVoice(false);
            }}
          >
            <Paperclip className="w-5 h-5 text-muted-foreground" />
          </Button>

          {/* Voice */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
              "h-9 w-9 shrink-0",
              (showVoice || isRecording) && "bg-muted"
            )}
            onClick={() => {
              setShowVoice((v) => !v);
              setShowAttachments(false);
            }}
          >
            <Mic
              className={cn(
                "w-5 h-5",
                isRecording ? "text-destructive animate-pulse" : "text-muted-foreground"
              )}
            />
          </Button>

          {/* Input. A one-line text BOX (a textarea that grows as you type) rather than an <input>: Chrome on Android puts a
              strip of key / card / pin icons (saved passwords, cards, addresses) above the keyboard for an <input>, and never for a
              textarea. Enter sends (Shift+Enter starts a new line). */}
          <textarea
            ref={inputRef}
            rows={1}
            placeholder="Type a message..."
            enterKeyHint="send"
            autoComplete="off"
            autoCorrect="on"
            spellCheck
            data-lpignore="true"
            data-1p-ignore="true"
            data-form-type="other"
            aria-label="Type a message"
            // min-w-0: a text field never shrinks below its default width (about 20 characters) on its own, which pushed the row
            // wider than a 360px phone and squashed the send button
            className="min-w-0 flex-1 resize-none bg-background border border-border rounded-[1.375rem] px-4 py-2 text-sm leading-5 placeholder:overflow-hidden placeholder:whitespace-nowrap placeholder:text-ellipsis focus:outline-none focus:ring-2 focus:ring-primary/20"
            style={{ fontSize: "16px", maxHeight: "7.5rem" }}
            value={newMessage}
            onChange={(e) => {
              setNewMessage(e.target.value);
              handleTypingInput();
            }}
            onKeyDown={(e) => {
              // (a key pressed while a word is still being composed, e.g. in Japanese, must not send)
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                sendMessage();
              }
            }}
          />

          {/* Send */}
          <Button
            type="submit"
            disabled={!newMessage.trim()}
            className="rounded-full h-11 w-11 md:h-10 md:w-10 p-0 shrink-0"
          >
            <Send className="w-4 h-4" />
          </Button>
        </form>

        {/* Connection status */}
        <div className="flex items-center justify-end gap-1 mt-2 text-xs text-muted-foreground">
          <span
            className={cn(
              "w-2 h-2 rounded-full",
              connectionStatus === "connected"
                ? "bg-green-500"
                : connectionStatus === "connecting"
                ? "bg-yellow-500 animate-pulse"
                : "bg-red-500"
            )}
          />
          <span className="capitalize">{connectionStatus}</span>
        </div>
      </footer>

      {/* Notification audio */}
      <audio
        ref={notificationRef}
        src="/notification.mp3"
        preload="auto"
        className="hidden"
      />

      {/* Image Lightbox */}
      <ImageLightbox
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        src={lightboxImage}
        images={lightboxImages}
        currentIndex={lightboxIndex}
        onNavigate={(idx) => {
          setLightboxIndex(idx);
          setLightboxImage(lightboxImages[idx] || "");
        }}
      />
    </div>
  );
};

export default CoupleChat;
