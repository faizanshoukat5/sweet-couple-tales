import { useChatLive } from '@/lib/chatLive';
import { useAuth } from './useAuth';

/**
 * Unread count, "partner is typing" and "partner is online" for the dashboard (badge on the chat icon, green dot).
 * Everything comes from the one shared live connection in lib/chatLive.ts, the same one the chat itself uses.
 * `status` is our own connection ('connecting' | 'connected' | 'disconnected'), so a screen can say "connecting" instead of
 * a misleading "offline" while we cannot hear the partner yet; `tick` goes up whenever the chat's messages changed.
 * `partnerLastSeen` is when the partner was last seen (milliseconds, this device's clock; null = not known).
 * `partnerDays` / `shareDays` carry the days each of you saved a memory on (dates only) for the couple's streak.
 */
export function useChatStatus(partnerId: string | null) {
  const { user } = useAuth();
  const { unreadCount, partnerTyping, isOnline, status, tick, partnerDays, shareDays, partnerLastSeen } = useChatLive(user?.id, partnerId);
  return { unreadCount, partnerTyping, isOnline, status, tick, partnerDays, shareDays, partnerLastSeen };
}
