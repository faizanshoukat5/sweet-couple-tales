import { GENDER_OPTIONS, type Gender } from '@/lib/cycleRole';
import { cn } from '@/lib/utils';

/** "Your gender": two big choices. It decides who tracks a cycle and who follows along. */
export function GenderPicker({ value, onChange, disabled, className }: { value: Gender | null; onChange: (g: Gender) => void; disabled?: boolean; className?: string }) {
  return (
    <div role="radiogroup" aria-label="Your gender" className={cn('flex flex-wrap gap-2', className)}>
      {GENDER_OPTIONS.map(o => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={disabled}
          data-gender={o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'min-h-[40px] flex-1 whitespace-nowrap rounded-full border px-3 text-sm font-semibold transition active:scale-95 disabled:opacity-60',
            value === o.value ? 'border-primary bg-primary text-primary-foreground shadow-soft' : 'border-border bg-background text-foreground hover:bg-accent'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
