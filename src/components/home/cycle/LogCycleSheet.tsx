import { useState } from 'react';
import { Minus, Plus, StickyNote } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { useMediaQuery } from '../useMediaQuery';
import type { NewCycleLog } from '../useCycles';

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

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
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

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'min-h-[40px] rounded-full border px-3.5 text-sm font-medium transition active:scale-95',
        active ? 'border-primary bg-primary text-primary-foreground shadow-soft' : 'border-border bg-background text-foreground hover:bg-accent'
      )}
    >
      {children}
    </button>
  );
}

/** `counted`: the cycle length was measured from logged periods (otherwise it is the 28-day default or what was typed last) */
type LogDefaults = { cycleLength: number; periodLength: number; hasHistory: boolean; counted?: boolean };

function LogForm({ defaults, saving, onSave }: { defaults: LogDefaults; saving: boolean; onSave: (v: NewCycleLog) => void }) {
  const [start, setStart] = useState(ymd(new Date()));
  const [cycleLength, setCycleLength] = useState(defaults.cycleLength);
  const [periodLength, setPeriodLength] = useState(defaults.periodLength);
  const [mood, setMood] = useState('');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);

  const today = ymd(new Date());
  const yesterday = daysAgoYmd(1);
  const toggle = (s: string) => setSymptoms(p => (p.includes(s) ? p.filter(x => x !== s) : [...p, s]));
  const valid = !!start && start <= today;

  return (
    <form
      onSubmit={e => { e.preventDefault(); if (valid) onSave({ cycle_start_date: start, cycle_length: cycleLength, period_length: periodLength, mood, symptoms, notes }); }}
      className="space-y-6"
    >
      <section aria-labelledby="log-when" className="space-y-3">
        <h3 id="log-when" className="font-sans text-sm font-bold text-foreground">First day of your period</h3>
        <div className="flex flex-wrap items-center gap-2">
          <Chip active={start === today} onClick={() => setStart(today)}>Today</Chip>
          <Chip active={start === yesterday} onClick={() => setStart(yesterday)}>Yesterday</Chip>
          <input
            type="date"
            value={start}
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

      <section aria-labelledby="log-mood" className="space-y-3">
        <h3 id="log-mood" className="font-sans text-sm font-bold text-foreground">How are you feeling? <span className="font-normal text-muted-foreground">Optional</span></h3>
        <div className="flex flex-wrap gap-2">
          {MOODS.map(m => (
            <Chip key={m.value} active={mood === m.value} onClick={() => setMood(mood === m.value ? '' : m.value)}>
              <span aria-hidden>{m.emoji}</span> {m.value}
            </Chip>
          ))}
        </div>
      </section>

      <section aria-labelledby="log-symptoms" className="space-y-3">
        <h3 id="log-symptoms" className="font-sans text-sm font-bold text-foreground">Symptoms <span className="font-normal text-muted-foreground">Optional</span></h3>
        <div className="flex flex-wrap gap-2">
          {SYMPTOMS.map(s => <Chip key={s} active={symptoms.includes(s)} onClick={() => toggle(s)}>{s}</Chip>)}
        </div>
      </section>

      {showNotes ? (
        <Textarea
          value={notes}
          onChange={e => setNotes(e.target.value)}
          rows={3}
          autoFocus
          placeholder="Anything you want to remember..."
          aria-label="Notes"
          className="rounded-2xl"
        />
      ) : (
        <button type="button" onClick={() => setShowNotes(true)} className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-primary">
          <StickyNote className="h-4 w-4" /> Add a note
        </button>
      )}

      {/* on a phone the Save button stays pinned to the bottom of the sheet, so it is always in reach */}
      <div className="sticky bottom-0 z-10 -mx-4 border-t border-border/60 bg-card px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 md:-bottom-6 md:-mx-6 md:-mb-6 md:px-6 md:pb-5">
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
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl sm:max-w-lg">
          <DialogHeader>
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
      <DrawerContent className="max-h-[92dvh] rounded-t-[28px] bg-card">
        <DrawerHeader className="pb-2 text-left">
          <DrawerTitle className="font-serif text-2xl">Log your period</DrawerTitle>
          <DrawerDescription>It takes a few seconds and keeps your predictions accurate.</DrawerDescription>
        </DrawerHeader>
        <div data-vaul-no-drag className="min-h-0 flex-1 overflow-y-auto px-4 pt-2">
          <LogForm defaults={defaults} saving={saving} onSave={save} />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
