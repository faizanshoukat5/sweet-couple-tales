import { useEffect, useState } from 'react';
import { lastSeenRefreshMs, presenceText } from '@/lib/lastSeen';

/**
 * The line under your partner's name ("typing…", "Online", "last seen 5 min ago", "Connecting…", "Offline"), kept up to date by
 * itself: it follows the live connection the moment anything changes, and while the partner is away it re-works the wording
 * ("just now" → "1 min ago" → "2 min ago" …) every few seconds, again when you come back to the tab, and never when nobody
 * could see the change.
 */
export interface PresenceSource {
  partnerTyping: boolean;
  isOnline: boolean;
  status: 'connecting' | 'connected' | 'disconnected';
  partnerLastSeen: number | null;
}

export function usePresenceText(chat: PresenceSource): string {
  const counting = !chat.isOnline && !chat.partnerTyping && chat.status === 'connected' && chat.partnerLastSeen !== null;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!counting) return;
    setNow(Date.now());
    const every = lastSeenRefreshMs(chat.partnerLastSeen);
    const tick = () => { if (document.visibilityState === 'visible') setNow(Date.now()); };
    const timer = window.setInterval(tick, every);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
    // (the interval length depends on how old the time is: it is chosen again whenever the time itself changes)
  }, [counting, chat.partnerLastSeen]);

  return presenceText({
    typing: chat.partnerTyping,
    online: chat.isOnline,
    status: chat.status,
    lastSeen: chat.partnerLastSeen,
    now: counting ? now : Date.now(),
  });
}
