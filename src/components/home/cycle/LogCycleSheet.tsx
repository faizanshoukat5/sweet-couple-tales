import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { useMediaQuery } from '../useMediaQuery';
import type { NewCycleLog } from '../useCycles';
import { Chip } from './cycleOptions';

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** nobody is logging periods from before this: it also stops a half-typed year (0002) from being saved */
const EARLIEST = '2000-01-01';
const daysAgoYmd = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return ymd(d); };

function Stepper({ label, hint, value, min, max, unit, onChange }: { label: string; hint?: string; value: number; min: number; max: number; unit: string; onChange: (n: number) => void }) {
  const btn = 'grid h-11 w-11 place-items-center rounded-full border border-border bg-background text-foreground transition active:scale-95 hover:bg-accent disabled:opacity-40';
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted/60 px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">{label}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      <div className="flex items-center gap-3">
        <button type="button" className={btn} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`Decrease ${label.toLowerCase()}`}>
          <Minus className="h-4 w-4" />
        </button>
        <span className="min-w-[3.5rem] text-center">
          <span className="font-serif text-2xl font-bold text-foreground" aria-live="polite">{value}</span>
          <span className="ml-1 text-xs text-muted-foreground">{unit}</span>
        </span>
        <button type="button" className={btn} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`Increase ${label.toLowerCase()}`}>
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/** `counted`: the cycle length was measured from logged periods (otherwise it is the 28-day default or what was typed last) */
type LogDefaults = { cycleLength: number; periodLength: number; hasHistory: boolean; counted?: boolean };

/**
 * Only what a period needs: the first day and the two lengths. How you feel and your symptoms are NOT part of this:
 * they are an everyday check-in on the page (DailyCheckin), not something you only fill in when a period starts.
 * The fields scroll inside the sheet (only when the window is too short) and the Save button stays under them.
 */
function LogForm({ defaults, saving, onSave }: { defaults: LogDefaults; saving: boolean; onSave: (v: NewCycleLog) => void }) {
  const [start, setStart] = useState(ymd(new Date()));
  const [cycleLength, setCycleLength] = useState(defaults.cycleLength);
  const [periodLength, setPeriodLength] = useState(defaults.periodLength);

  const today = ymd(new Date());
  const yesterday = daysAgoYmd(1);
  const valid = start >= EARLIEST && start <= today;

  return (
    <form
      onSubmit={e => { e.preventDefault(); if (valid) onSave({ cycle_start_date: start, cycle_length: cycleLength, period_length: periodLength }); }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div data-log-fields className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 pb-4 pt-2 [scrollbar-color:hsl(var(--border))_transparent] [scrollbar-width:thin] md:px-6">
        <section aria-labelledby="log-when" className="space-y-3">
          <h3 id="log-when" className="font-sans text-sm font-bold text-foreground">First day of your period</h3>
          <div className="flex flex-wrap items-center gap-2">
            <Chip active={start === today} onClick={() => setStart(today)}>Today</Chip>
            <Chip active={start === yesterday} onClick={() => setStart(yesterday)}>Yesterday</Chip>
            <input
              type="date"
              value={start}
              min={EARLIEST}
              max={today}
              onChange={e => setStart(e.target.value)}
              aria-label="Pick the first day of your period"
              className="h-10 min-w-0 flex-1 rounded-full border border-border bg-background px-4 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </section>

        <section aria-label="Cycle and period length" className="space-y-2.5">
          <Stepper
            label="Cycle length"
            hint={defaults.counted ? 'Counted from your logged periods' : defaults.hasHistory ? 'From your last entry' : 'Not sure? Leave it at 28 and we will count it for you'}
            value={cycleLength}
            min={20}
            max={60}
            unit="days"
            onChange={setCycleLength}
          />
          <Stepper label="Period length" hint={defaults.hasHistory ? 'From your recent cycles' : 'Most periods last 3 to 7 days'} value={periodLength} min={1} max={14} unit="days" onChange={setPeriodLength} />
        </section>
      </div>

      <div className="border-t border-border/60 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 md:px-6 md:pb-5">
        <Button type="submit" variant="romantic" size="lg" disabled={!valid || saving} className="h-12 w-full rounded-full text-base hover:scale-100">
          {saving ? 'Saving...' : 'Save period'}
        </Button>
      </div>
    </form>
  );
}

interface LogCycleSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  saving: boolean;
  defaults: LogDefaults;
  onSave: (v: NewCycleLog) => Promise<boolean>;
}

/** Bottom sheet on phones, centred dialog from tablet width up. The form only exists while the sheet is open, so it always starts fresh. */
export function LogCycleSheet({ open, onOpenChange, saving, defaults, onSave }: LogCycleSheetProps) {
  const desktop = useMediaQuery('(min-width: 768px)');
  const save = async (v: NewCycleLog) => { if (await onSave(v)) onOpenChange(false); };

  if (desktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        {/* the box itself never scrolls (that is what squared off one side of its corners): it clips to its rounded shape and only the fields inside scroll */}
        <DialogContent data-log-sheet className="flex max-h-[90vh] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-lg sm:rounded-3xl">
          <DialogHeader className="px-6 pb-3 pt-6 pr-12">
            <DialogTitle className="font-serif text-2xl">Log your period</DialogTitle>
            <DialogDescription>It takes a few seconds and keeps your predictions accurate.</DialogDescription>
          </DialogHeader>
          <LogForm defaults={defaults} saving={saving} onSave={save} />
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent data-log-sheet className="max-h-[92dvh] rounded-t-[28px] bg-card">
        <DrawerHeader className="pb-2 text-left">
          <DrawerTitle className="font-serif text-2xl">Log your period</DrawerTitle>
          <DrawerDescription>It takes a few seconds and keeps your predictions accurate.</DrawerDescription>
        </DrawerHeader>
        <div data-vaul-no-drag className="flex min-h-0 flex-1 flex-col">
          <LogForm defaults={defaults} saving={saving} onSave={save} />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
