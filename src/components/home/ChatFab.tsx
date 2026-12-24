import { ChatLogo } from '@/components/ChatLogo';
import { ChatCouple } from './ChatCouple';
import { useHome } from './HomeContext';
import './chatFab.css';

/**
 * The animated Chat button, floating at the bottom-right of the screen (tablet and computer: on a phone Chat is a tab
 * in the bottom bar). It disappears while the chat is open. Opening it shows the chat as a side bar.
 */
export function ChatFab() {
  const { chat, chatOpen, setChatOpen, partnerName } = useHome();
  if (chatOpen) return null;

  const unread = chat.unreadCount;
  const label = chat.partnerTyping ? 'typing...' : partnerName ? `Chat with ${partnerName}` : 'Chat';

  return (
    <button
      type="button"
      onClick={() => setChatOpen(true)}
      data-chat-fab
      data-unread={unread > 0}
      data-typing={chat.partnerTyping}
      aria-label={unread > 0 ? `Open chat, ${unread} unread` : partnerName ? `Open chat with ${partnerName}` : 'Open chat'}
      className="chat-fab hidden md:flex"
    >
      <ChatCouple className="chat-fab-couple" />
      <span className="chat-fab-icon">
        <ChatLogo title="" className="h-7 w-auto" />
        {chat.isOnline && <span className="chat-fab-online" aria-hidden />}
      </span>
      <span className="chat-fab-label" aria-hidden>
        {chat.partnerTyping ? (
          <span className="chat-fab-dots"><i /><i /><i /></span>
        ) : (
          label
        )}
      </span>
      {unread > 0 && <span className="chat-fab-badge">{unread > 99 ? '99+' : unread}</span>}
    </button>
  );
}
