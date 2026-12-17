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
    <HomeCard id={FOODS_ANCHOR} data-cycle-foods className="scroll-mt-24 p-3 sm:p-5">
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <Eyebrow>Best foods now</Eyebrow>
          <h2 className="mt-1 font-serif text-base font-bold leading-tight text-foreground min-[400px]:text-lg sm:text-xl">What to eat right now</h2>
          <p className="text-xs text-muted-foreground sm:text-sm">The numbers are for one serving.</p>
        </div>
        <PhaseChip phaseKey={phaseKey} label={phaseLabel} />
      </div>

      {/* three foods side by side on every screen; on a phone each one is a narrow column (emoji, name, serving and kcal stacked), from `md` the original wide cards */}
      <ul className="mt-2 grid grid-cols-3 gap-1.5 min-[400px]:gap-2 sm:mt-3 md:gap-3">
        {foods.map(f => (
          <li key={f.id} data-food-detail={f.id} className="flex min-w-0 flex-col gap-1.5 rounded-xl bg-muted/50 p-1.5 min-[400px]:p-2 md:gap-2.5 md:rounded-2xl md:p-3">
            <div className="flex flex-col items-center gap-1 text-center md:flex-row md:gap-3 md:text-left">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-lg leading-none md:h-11 md:w-11 md:rounded-xl md:text-2xl" style={{ background: PHASE_TINT[phaseKey] }} aria-hidden>{f.emoji}</span>
              <div className="w-full min-w-0 md:flex-1">
                <p className="break-words text-xs font-semibold leading-tight text-foreground md:truncate md:text-sm md:leading-5">{f.name}</p>
                <p className="break-words text-[10px] leading-tight text-muted-foreground md:truncate md:text-xs md:leading-4">{f.serving}</p>
              </div>
              <p className="shrink-0 text-center leading-none md:text-right">
                <span data-food-kcal className="font-serif text-lg font-bold text-foreground md:text-2xl">{f.kcal}</span>
                <span className="ml-0.5 text-[10px] font-semibold text-muted-foreground md:ml-1 md:text-xs">kcal</span>
              </p>
            </div>
            <ul className="flex flex-wrap justify-center gap-1 md:justify-start md:gap-1.5">
              {MACROS.map(m => (
                <li key={m.key} className="inline-flex items-center gap-1 rounded-full bg-white/80 px-1.5 py-0.5 text-[9px] font-semibold text-foreground md:gap-1.5 md:px-2.5 md:py-1 md:text-[11px]">
                  <span className="h-1.5 w-1.5 rounded-full md:h-2 md:w-2" style={{ background: m.color }} aria-hidden />
                  {m.label} <span className="font-bold">{grams(f[m.key])} g</span>
                </li>
              ))}
              <li className="inline-flex items-center rounded-full bg-accent px-1.5 py-0.5 text-[9px] font-semibold text-primary md:px-2.5 md:py-1 md:text-[11px]">{f.nutrient}</li>
            </ul>
            <p data-food-why className="text-[10px] leading-snug text-foreground md:text-xs">{f.why}</p>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[10px] leading-snug text-muted-foreground sm:mt-3 sm:text-[11px]">Approximate values for one serving. General guidance, not medical advice.</p>
    </HomeCard>
  );
}
