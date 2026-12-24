import { useState } from 'react';
import { cn } from '@/lib/utils';
import { useMediaQuery } from './useMediaQuery';

/** the mood faces that have a moving version in public/emoji (named by their code point) */
const MOVING = new Set(['1f60a', '1f929', '1f970', '1f610', '1f622', '1f620', '1f60c', '26a1', '1f634', '1f624', '1f62b']);

/**
 * A face that moves. It takes its size from the text around it, like the emoji it replaces. The ordinary emoji is shown
 * instead when the device asks for less motion, or the picture cannot be loaded. Decorative: say the mood in words too.
 */
export function AnimatedEmoji({ emoji, className }: { emoji: string; className?: string }) {
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [failed, setFailed] = useState(false);
  const code = emoji.codePointAt(0)?.toString(16) ?? '';
  if (still || failed || !MOVING.has(code)) return <span aria-hidden data-emoji={emoji} className={className}>{emoji}</span>;
  return (
    <img
      src={`${import.meta.env.BASE_URL}emoji/${code}.webp`}
      alt=""
      aria-hidden
      data-emoji={emoji}
      draggable={false}
      decoding="async"
      onError={() => setFailed(true)}
      className={cn('inline-block h-[1.25em] w-[1.25em] select-none align-middle', className)}
    />
  );
}
