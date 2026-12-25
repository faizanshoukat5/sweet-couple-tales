import faces from '@/assets/couple/faces.webp';
import sitBoy from '@/assets/couple/sit-boy.webp';
import sitGirl from '@/assets/couple/sit-girl.webp';
import heart from '@/assets/cta/heart.webp';
import { cn } from '@/lib/utils';

/**
 * Our own little couple. Both of them sit on top of the Chat button with their mugs; `headsOnly` is just the two
 * faces, peeking over something (the top bar and the phone's Chat tab). Cut from the same artwork as the home
 * page's "Shared Memories" picture; the movement is in chatFab.css.
 */
export function ChatCouple({ className, headsOnly = false }: { className?: string; headsOnly?: boolean }) {
  if (headsOnly) {
    return <img src={faces} alt="" width={240} height={121} draggable={false} className={cn('max-w-none select-none', className)} />;
  }
  return (
    <span className={className} data-chat-couple aria-hidden>
      <img src={sitBoy} alt="" draggable={false} className="couple-sit" />
      <img src={heart} alt="" draggable={false} className="couple-heart" />
      <img src={sitGirl} alt="" draggable={false} className="couple-sit couple-sit-2" />
    </span>
  );
}
