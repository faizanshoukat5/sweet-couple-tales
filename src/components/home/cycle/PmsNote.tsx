import { CloudSun } from 'lucide-react';
import { pmsHeadline, pmsSoon, type CyclePrediction } from '@/lib/cyclePhases';
import { HomeCard } from '../bits';
import { PHASE_TINT } from './CycleDial';

/** A heads-up shortly before and during the PMS days. Give a name when it is said to the partner. */
export function PmsNote({ prediction, name }: { prediction: CyclePrediction; name?: string }) {
  const soon = pmsSoon(prediction);
  if (soon === null) return null;
  return (
    <HomeCard data-pms-note className="flex items-start gap-3 p-4 sm:p-5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-[#9B3A58]" style={{ background: PHASE_TINT.luteal }}><CloudSun className="h-5 w-5" /></span>
      <div className="min-w-0">
        <h2 className="font-serif text-lg font-bold leading-tight text-foreground">{pmsHeadline(soon, name)}</h2>
        <p className="text-sm text-muted-foreground">
          {name ? 'Not everyone gets PMS. Be patient, listen, and keep a favourite snack nearby.' : 'Not everyone gets PMS. Rest, water and less salt and caffeine may help.'}
        </p>
      </div>
    </HomeCard>
  );
}
