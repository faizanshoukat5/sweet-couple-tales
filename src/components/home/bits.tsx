import { forwardRef, useState, type ReactNode, type HTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/** The one card style used across the new home: soft paper, big radius, plenty of padding, so every block stands alone. */
export const HomeCard = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function HomeCard({ className, ...props }, ref) {
  return (
    <div
      ref={ref}
      className={cn('rounded-3xl border border-white/80 bg-card/95 p-5 shadow-soft sm:p-6', className)}
      {...props}
    />
  );
});

/** A heading that sits above a group of tiles (outside a card), with an optional link on the right. */
export function SectionHeading({ title, to, linkLabel = 'See all', className }: { title: string; to?: string; linkLabel?: string; className?: string }) {
  return (
    <div className={cn('mb-3 flex items-end justify-between gap-3 px-1', className)}>
      <h2 className="font-serif text-xl font-bold leading-tight text-foreground sm:text-2xl">{title}</h2>
      {to && (
        <Link to={to} className="inline-flex min-h-[44px] items-center gap-0.5 text-sm font-semibold text-primary hover:underline">
          {linkLabel} <ChevronRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

/** Small uppercase label used at the top of a card. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground', className)}>{children}</p>;
}

/**
 * Round photo with a lettered fallback (no broken image, no external placeholder file). A chosen emoji avatar
 * (picked in the profile editor) shows when there is no photo.
 */
export function PersonAvatar({ url, emoji, name, className }: { url?: string | null; emoji?: string | null; name: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const initial = (name || '?').trim().charAt(0).toUpperCase();
  if (emoji && !(url && !failed)) {
    return (
      <span role="img" aria-label={name} className={cn('grid place-items-center rounded-full bg-accent leading-none', className)}>
        {emoji}
      </span>
    );
  }
  return url && !failed ? (
    <img src={url} alt={name} onError={() => setFailed(true)} className={cn('rounded-full bg-muted object-cover', className)} />
  ) : (
    <span
      role="img"
      aria-label={name}
      className={cn('grid place-items-center rounded-full bg-gradient-romantic font-serif font-bold text-white', className)}
    >
      {initial}
    </span>
  );
}

// Date maths (next occurrence, countdowns) lives in src/lib/eventDates.ts; event colours and names in ./eventKinds.ts.
