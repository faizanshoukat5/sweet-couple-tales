import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export const MOODS = [
  { value: 'Happy', emoji: '\u{1F60A}' },
  { value: 'Calm', emoji: '\u{1F60C}' },
  { value: 'Energetic', emoji: '⚡' },
  { value: 'Tired', emoji: '\u{1F634}' },
  { value: 'Irritable', emoji: '\u{1F624}' },
  { value: 'Crampy', emoji: '\u{1F62B}' },
];

export const SYMPTOMS = [
  'Cramps', 'Bloating', 'Headache', 'Mood changes', 'Acne', 'Breast tenderness',
  'Back pain', 'Fatigue', 'Food cravings', 'Nausea', 'Sleep changes',
];

/** a pill you tap to switch on and off (used by the period sheet and the daily check-in) */
export function Chip({ active, onClick, children, compact, className, ...rest }: { active: boolean; onClick: () => void; children: ReactNode; compact?: boolean; className?: string } & Record<`data-${string}`, string | undefined>) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-full border font-medium transition active:scale-95',
        compact ? 'min-h-[34px] px-3 text-[13px]' : 'min-h-[40px] px-3.5 text-sm',
        active ? 'border-primary bg-primary text-primary-foreground shadow-soft' : 'border-border bg-background text-foreground hover:bg-accent',
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
