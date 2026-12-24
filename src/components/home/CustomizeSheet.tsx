import { ArrowDown, ArrowUp, Eye, EyeOff, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { defaultLayout, isDefaultLayout, isHidden, moveSection, toggleSection, type SectionKey } from '@/lib/dashboardLayout';
import { useHome } from './HomeContext';
import { ResponsiveSheet } from './ResponsiveSheet';

/** what each dashboard block is called in the customise list */
export const SECTION_INFO: Record<SectionKey, { label: string; hint: string; emoji: string }> = {
  'love-note': { label: 'Love note', hint: 'The daily note from your partner', emoji: '\u{1F48C}' },
  'add-memory': { label: 'Add a memory', hint: 'Your latest photos, and a quick way to add one', emoji: '\u{1F4F7}' },
  'on-this-day': { label: 'On this day', hint: 'A memory from this date in an earlier month or year, when there is one', emoji: '\u{2728}' },
  mood: { label: 'Mood check-in', hint: 'How you are both feeling today', emoji: '\u{1F60A}' },
  'coming-up': { label: 'Coming up', hint: 'Your calendar of dates and events', emoji: '\u{1F4C5}' },
  cycle: { label: 'Cycle', hint: 'Where you are in your cycle', emoji: '\u{1F319}' },
  'date-ideas': { label: 'Date ideas', hint: 'Spin for something to do together', emoji: '\u{1F339}' },
  'love-language': { label: 'Love languages', hint: 'How each of you feels loved', emoji: '\u{1F495}' },
  memories: { label: 'Recent memories', hint: 'Your latest photos and stories', emoji: '\u{1F4F8}' },
};

function CustomizeList() {
  const { layout, setLayout } = useHome();
  const shown = layout.order.length - layout.hidden.length;

  return (
    <div className="space-y-4 pb-2" data-customize-list>
      <p className="text-sm text-muted-foreground">
        Switch blocks on or off and move them up or down. Only you see this layout, and it is saved on this device.
      </p>

      <ul className="space-y-2">
        {layout.order.map((key, i) => {
          const info = SECTION_INFO[key];
          const hidden = isHidden(layout, key);
          const last = layout.order.length - 1;
          return (
            <li
              key={key}
              data-section={key}
              data-hidden={hidden}
              className={cn(
                'flex items-center gap-3 rounded-2xl border border-border/70 bg-background/70 px-3 py-2.5 transition-opacity',
                hidden && 'opacity-60'
              )}
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent text-xl" aria-hidden>{info.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-foreground">{info.label}</span>
                <span className="block truncate text-xs text-muted-foreground">{info.hint}</span>
              </span>
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setLayout(moveSection(layout, key, -1))}
                  disabled={i === 0}
                  aria-label={`Move ${info.label} up`}
                  className="grid h-10 w-10 place-items-center rounded-full text-foreground transition hover:bg-accent active:scale-95 disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLayout(moveSection(layout, key, 1))}
                  disabled={i === last}
                  aria-label={`Move ${info.label} down`}
                  className="grid h-10 w-10 place-items-center rounded-full text-foreground transition hover:bg-accent active:scale-95 disabled:opacity-30"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <Switch
                  checked={!hidden}
                  onCheckedChange={() => setLayout(toggleSection(layout, key))}
                  aria-label={`Show ${info.label}`}
                  className="ml-1.5"
                />
              </div>
            </li>
          );
        })}
      </ul>

      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        {shown === 0 ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        {shown === 0 ? 'Everything is hidden. Switch a block on to see it again.' : `${shown} of ${layout.order.length} blocks showing`}
      </p>

      <Button
        type="button"
        variant="outline"
        className="h-11 w-full rounded-full"
        disabled={isDefaultLayout(layout)}
        onClick={() => setLayout(defaultLayout())}
      >
        <RotateCcw className="h-4 w-4" /> Back to the original layout
      </Button>
    </div>
  );
}

/** "Customise your dashboard": a bottom sheet on a phone, a dialog on a bigger screen. Changes apply live. */
export function CustomizeSheet() {
  const { customizeOpen, setCustomizeOpen } = useHome();
  return (
    <ResponsiveSheet
      open={customizeOpen}
      onOpenChange={setCustomizeOpen}
      title="Customise your dashboard"
      description="Choose what you see on your home screen."
    >
      <CustomizeList />
    </ResponsiveSheet>
  );
}
