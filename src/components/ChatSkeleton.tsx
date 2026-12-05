import { cn } from '@/lib/utils';

// (side, width, height) of the grey bubbles: a believable little conversation, newest at the bottom like the real chat
const BUBBLES: Array<['left' | 'right', string, string]> = [
  ['left', 'w-44', 'h-10'],
  ['right', 'w-32', 'h-10'],
  ['right', 'w-52', 'h-14'],
  ['left', 'w-56', 'h-14'],
  ['right', 'w-28', 'h-10'],
  ['left', 'w-40', 'h-10'],
];

/**
 * What the chat shows while its messages are on the way (instead of "No messages yet", which would be untrue): grey
 * bubbles in the shape of a conversation that gently pulse. It fades in a moment late, so a chat that opens instantly
 * (its messages were already fetched in the background) never flashes it.
 */
export function ChatSkeleton({ failed = false, className }: { failed?: boolean; className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading your messages"
      data-chat-loading
      className={cn('flex h-full min-h-[240px] flex-col justify-end gap-3 px-1 pb-1', className)}
    >
      <div className="flex flex-col gap-3 animate-in fade-in-0 fill-mode-backwards delay-150 duration-300 motion-reduce:animate-none">
        {BUBBLES.map(([side, w, h], i) => (
          <div key={i} className={cn('flex', side === 'right' ? 'justify-end' : 'justify-start')}>
            <div
              className={cn(
                'animate-pulse rounded-2xl bg-muted-foreground/15 motion-reduce:animate-none',
                side === 'right' ? 'rounded-br-md' : 'rounded-bl-md',
                w,
                h
              )}
              style={{ animationDelay: `${i * 120}ms` }}
            />
          </div>
        ))}
        <p className="pt-1 text-center text-xs text-muted-foreground">
          {failed ? 'Could not load the chat. Trying again…' : 'Loading your messages…'}
        </p>
      </div>
    </div>
  );
}
