import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { PhaseKey } from '@/lib/cyclePhases';
import { PHASE_FOODS } from '@/lib/cycleFoods';
import { PHASE_COLOR, PHASE_TINT } from './CycleDial';

export function PhaseChip({ phaseKey, label }: { phaseKey: PhaseKey; label: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold text-foreground" style={{ background: PHASE_TINT[phaseKey] }}>
      <span className="h-2 w-2 rounded-full" style={{ background: PHASE_COLOR[phaseKey] }} aria-hidden />
      {label}
    </span>
  );
}

/**
 * The front of the dashboard card: just the foods that suit today's phase, each with the one nutrient it is picked
 * for (Iron, Omega-3...). Nothing else, so it stays calm. Each food opens the "Best foods now" card inside the cycle
 * tracker (`to`), where the calories and all the details live (see PhaseFoodsCard).
 */
export function PhaseFoods({ phaseKey, phaseLabel, to, className }: { phaseKey: PhaseKey; phaseLabel: string; to: string; className?: string }) {
  const foods = PHASE_FOODS[phaseKey];

  return (
    <section data-phase-foods aria-label={`Best foods in your ${phaseLabel} phase`} className={cn('min-w-0', className)}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Best foods now</h3>
        <PhaseChip phaseKey={phaseKey} label={phaseLabel} />
      </div>

      <ul className="space-y-1">
        {foods.map(f => (
          <li key={f.id} data-food={f.id}>
            <Link
              to={to}
              data-foods-open
              aria-label={`${f.name}, ${f.nutrient}. See calories and details in the cycle tracker`}
              className="flex w-full items-center gap-2.5 rounded-xl bg-muted/50 px-2 py-1.5 text-left transition hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring active:scale-[0.99]"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-lg leading-none" style={{ background: PHASE_TINT[phaseKey] }} aria-hidden>{f.emoji}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{f.name}</span>
              <span data-food-nutrient className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-primary">{f.nutrient}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
