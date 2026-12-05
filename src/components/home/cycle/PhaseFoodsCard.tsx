import type { PhaseKey } from '@/lib/cyclePhases';
import { PHASE_FOODS, grams } from '@/lib/cycleFoods';
import { Eyebrow, HomeCard } from '../bits';
import { PHASE_TINT } from './CycleDial';
import { PhaseChip } from './PhaseFoods';

const MACROS = [
  { key: 'protein', label: 'Protein', color: '#B73158' },
  { key: 'carbs', label: 'Carbs', color: '#F2A93B' },
  { key: 'fat', label: 'Fat', color: '#D88CA0' },
] as const;

/** Anchor the dashboard's food rows link to (`/dashboard/cycle#foods`). */
export const FOODS_ANCHOR = 'foods';

/**
 * A card inside the cycle tracker with everything about the foods that suit today's phase: the serving, calories,
 * protein / carbs / fat and a line on why each one helps. (The dashboard card only shows the names and the key nutrient.)
 */
export function PhaseFoodsCard({ phaseKey, phaseLabel }: { phaseKey: PhaseKey; phaseLabel: string }) {
  const foods = PHASE_FOODS[phaseKey];

  return (
    <HomeCard id={FOODS_ANCHOR} data-cycle-foods className="scroll-mt-24 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Eyebrow>Best foods now</Eyebrow>
          <h2 className="mt-1 font-serif text-lg font-bold leading-tight text-foreground sm:text-xl">What to eat right now</h2>
          <p className="text-xs text-muted-foreground sm:text-sm">The numbers are for one serving.</p>
        </div>
        <PhaseChip phaseKey={phaseKey} label={phaseLabel} />
      </div>

      <ul className="mt-3 grid gap-3 md:grid-cols-3">
        {foods.map(f => (
          <li key={f.id} data-food-detail={f.id} className="flex flex-col gap-2.5 rounded-2xl bg-muted/50 p-3">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-2xl leading-none" style={{ background: PHASE_TINT[phaseKey] }} aria-hidden>{f.emoji}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{f.name}</p>
                <p className="truncate text-xs text-muted-foreground">{f.serving}</p>
              </div>
              <p className="shrink-0 text-right leading-none">
                <span data-food-kcal className="font-serif text-2xl font-bold text-foreground">{f.kcal}</span>
                <span className="ml-1 text-xs font-semibold text-muted-foreground">kcal</span>
              </p>
            </div>
            <ul className="flex flex-wrap gap-1.5">
              {MACROS.map(m => (
                <li key={m.key} className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-foreground">
                  <span className="h-2 w-2 rounded-full" style={{ background: m.color }} aria-hidden />
                  {m.label} <span className="font-bold">{grams(f[m.key])} g</span>
                </li>
              ))}
              <li className="inline-flex items-center rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-primary">{f.nutrient}</li>
            </ul>
            <p data-food-why className="text-xs leading-snug text-foreground">{f.why}</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px] leading-snug text-muted-foreground">Approximate values for one serving. General guidance, not medical advice.</p>
    </HomeCard>
  );
}
