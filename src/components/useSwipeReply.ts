import { useRef, useState, type TouchEvent } from 'react';
import { swipeDirection, swipeOffset, swipeReplies } from '@/lib/swipeReply';

/**
 * Slide a message to reply, on touch screens. Put `rowRef` and `handlers` on the message's row and give it
 * `touch-action: pan-y`, so scrolling stays with the browser and sideways movement comes here.
 */
export function useSwipeReply(isOwn: boolean, enabled: boolean, onReply: () => void) {
  const rowRef = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const direction = useRef<1 | -1 | null>(null);
  const endedAt = useRef(0);
  // what the reply arrow needs: which side it is on, and whether letting go now would reply
  const [side, setSide] = useState<1 | -1 | null>(null);
  const [armed, setArmed] = useState(false);
  const armedRef = useRef(false);

  const arm = (next: boolean) => {
    if (next === armedRef.current) return;
    armedRef.current = next;
    setArmed(next);
    if (next) navigator.vibrate?.(10);
  };

  const finish = (reply: boolean) => {
    const swiped = direction.current !== null;
    start.current = null;
    direction.current = null;
    if (!swiped) return;
    endedAt.current = Date.now();
    const row = rowRef.current;
    if (row) {
      row.style.transition = 'transform 180ms ease-out';
      row.style.transform = '';
    }
    arm(false);
    setSide(null);
    if (reply) onReply();
  };

  const handlers = {
    onTouchStart: (e: TouchEvent) => {
      // not on the voice player or anything else that is dragged for its own sake, and not with two fingers
      const busy = (e.target as HTMLElement).closest('input, audio, video, [role="slider"], [data-no-menu]');
      start.current = enabled && !busy && e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
      direction.current = null;
    },
    onTouchMove: (e: TouchEvent) => {
      if (!start.current) return;
      const dx = e.touches[0].clientX - start.current.x;
      const dy = e.touches[0].clientY - start.current.y;
      if (direction.current === null) {
        const d = swipeDirection(dx, dy, isOwn);
        if (d === null) return;
        if (d === false) { start.current = null; return; }
        direction.current = d;
        setSide(d);
      }
      const row = rowRef.current;
      if (row) {
        row.style.transition = 'none';
        row.style.transform = `translateX(${swipeOffset(dx, direction.current)}px)`;
      }
      arm(swipeReplies(dx, direction.current));
    },
    // (replying here, inside the touch, lets the phone open its keyboard)
    onTouchEnd: () => finish(armedRef.current),
    onTouchCancel: () => finish(false),
  };

  /** true while sliding and just after, so the same touch does not also open the message menu */
  const justSwiped = () => direction.current !== null || Date.now() - endedAt.current < 400;

  return { rowRef, handlers, side, armed, justSwiped };
}
