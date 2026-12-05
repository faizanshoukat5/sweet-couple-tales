import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { EVENT_KINDS } from '../eventKinds';
import { ResponsiveSheet, SheetFooter } from '../ResponsiveSheet';

function AddEventForm({ initialDate, saving, onSave }: { initialDate: string; saving: boolean; onSave: (title: string, date: string, kind: string) => void }) {
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState('date');
  const [date, setDate] = useState(initialDate);
  const picked = EVENT_KINDS.find(k => k.key === kind)!;
  const valid = title.trim().length > 0 && !!date;

  return (
    <form
      onSubmit={e => { e.preventDefault(); if (valid && !saving) onSave(title.trim(), date, kind); }}
      className="space-y-6"
    >
      <section className="space-y-2">
        <label htmlFor="event-title" className="text-sm font-bold text-foreground">What is it?</label>
        <input
          id="event-title"
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="Dinner at our place, dentist, Sam's birthday"
          maxLength={80}
          className="h-12 w-full rounded-full border border-border bg-background px-5 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </section>

      <section aria-labelledby="event-kind" className="space-y-3">
        <h3 id="event-kind" className="font-sans text-sm font-bold text-foreground">What kind?</h3>
        <div className="flex flex-wrap gap-2">
          {EVENT_KINDS.map(k => {
            const active = k.key === kind;
            return (
              <button
                key={k.key}
                type="button"
                onClick={() => setKind(k.key)}
                aria-pressed={active}
                className={cn('inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold transition active:scale-95', active ? 'shadow-soft' : 'border-border bg-background text-foreground hover:bg-accent')}
                style={active ? { background: k.tint, borderColor: k.color, color: k.text } : undefined}
              >
                <span aria-hidden>{k.emoji}</span>
                {k.label}
              </button>
            );
          })}
        </div>
        <p className="text-sm text-muted-foreground">{picked.hint}.</p>
      </section>

      <section className="space-y-2">
        <label htmlFor="event-date" className="text-sm font-bold text-foreground">Date</label>
        <input
          id="event-date"
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          className="h-12 w-full rounded-full border border-border bg-background px-5 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </section>

      <SheetFooter>
        <Button type="submit" variant="romantic" size="lg" disabled={!valid || saving} className="h-12 w-full rounded-full text-base hover:scale-100">
          {saving ? 'Saving...' : 'Save event'}
        </Button>
      </SheetFooter>
    </form>
  );
}

interface AddEventSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** YYYY-MM-DD the date field starts with */
  initialDate: string;
  saving: boolean;
  onSave: (title: string, date: string, kind: string) => Promise<boolean>;
}

export function AddEventSheet({ open, onOpenChange, initialDate, saving, onSave }: AddEventSheetProps) {
  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title="Add an event" description="It shows on the calendar.">
      <AddEventForm
        initialDate={initialDate}
        saving={saving}
        onSave={async (t, d, k) => { if (await onSave(t, d, k)) onOpenChange(false); }}
      />
    </ResponsiveSheet>
  );
}
