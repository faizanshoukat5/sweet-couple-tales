/** Sliding a chat message sideways to reply to it (pure, so it can be tested on its own). Distances are in pixels. */

/** slide this far and letting go replies */
export const SWIPE_TRIGGER = 56;
/** the message never goes further than this */
export const SWIPE_MAX = 80;
/** movement smaller than this is still a tap or a hold */
const SLOP = 10;

/**
 * What a finger that moved by (dx, dy) is doing: null = too soon to tell, false = scrolling or the wrong way,
 * 1 = sliding the message right, -1 = left. Right works on every message; left only on your own, towards the middle.
 */
export function swipeDirection(dx: number, dy: number, isOwn: boolean): 1 | -1 | false | null {
  if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return null;
  if (Math.abs(dx) < Math.abs(dy) * 1.2) return false;
  if (dx > 0) return 1;
  return isOwn ? -1 : false;
}

/** how far the message moves: with the finger up to the trigger, then stiffly */
export function swipeOffset(dx: number, direction: 1 | -1): number {
  const d = Math.max(0, dx * direction);
  const eased = d <= SWIPE_TRIGGER ? d : SWIPE_TRIGGER + (d - SWIPE_TRIGGER) * 0.35;
  return direction * Math.min(SWIPE_MAX, eased);
}

export const swipeReplies = (dx: number, direction: 1 | -1) => dx * direction >= SWIPE_TRIGGER;
