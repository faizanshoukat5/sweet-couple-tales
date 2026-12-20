import { useEffect, useId, useState } from 'react';
import { format } from 'date-fns';
import type { PhaseKey, PhaseSegment } from '@/lib/cyclePhases';
import { PHASE_COLOR } from './CycleDial';
import './cycleOrb.css';

/** readable (dark) versions of the phase colours, for the words that sit on the liquid */
const PHASE_TEXT: Record<PhaseKey, string> = {
  period: '#9B2548',
  follicular: '#8A4A2E',
  fertile: '#7A4700',
  luteal: '#8A3A55',
};

const SIZE = 260;
const C = SIZE / 2;
const ARC_W = 10; // thickness of the phase ring
const R_ARC = 99; // the phase arcs
const R_DISC = 88; // the disc the liquid fills
const FRAME = R_ARC + ARC_W / 2 + 2; // half the visible square: the ring plus a hair of room (nothing else is drawn outside it)
const TEXT_INSET = ((FRAME - R_DISC) / (FRAME * 2)) * 100; // % of the box between its edge and the disc, so the words sit on the disc
const DISC_TOP = C - R_DISC;
const DISC_H = R_DISC * 2;
const WAVE_LEN = 110;
const WAVE_AMP = 5;
const WAVE_W = WAVE_LEN * 4;

const polar = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return [C + r * Math.sin(a), C - r * Math.cos(a)] as const;
};
function arc(a0: number, a1: number, r = R_ARC) {
  const [x0, y0] = polar(a0, r);
  const [x1, y1] = polar(a1, r);
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
/** one sine wave, wide enough to slide a full wavelength sideways and still cover the disc */
function wavePath(shift: number) {
  const pts: string[] = [];
  for (let x = 0; x <= WAVE_W; x += 5) pts.push(`L ${x} ${(WAVE_AMP + WAVE_AMP * Math.sin((x / WAVE_LEN) * Math.PI * 2 + shift)).toFixed(2)}`);
  return `M 0 ${DISC_H + WAVE_AMP * 2} ${pts.join(' ')} L ${WAVE_W} ${DISC_H + WAVE_AMP * 2} Z`;
}
const WAVE_BACK = wavePath(1.6);
const WAVE_FRONT = wavePath(0);

interface CycleOrbProps {
  cycleLength: number;
  segments: PhaseSegment[];
  /** 1-based day of the cycle; leave out for the "nothing logged yet" ring */
  day?: number;
  phase?: PhaseSegment;
  today?: Date;
  /** the words on the disc grow with the orb's own width (the dashboard card, where the orb is not the size the tracker page gives it) instead of fixed phone / laptop sizes, and never go below the tracker page's phone sizes (9 / 10 / 30 / 8px) */
  scaled?: boolean;
  className?: string;
}

/**
 * The cycle as a plain ring of phase colours around a disc of liquid (no numbers, no marker: the colour says where you are). The liquid
 * rises as the cycle goes on (a little on day 1, full on the last day) and takes the colour of the phase you are in; the arcs fill in
 * the same way. When the cycle starts again, the day goes back to 1 by itself, so the liquid drains and starts over.
 */
export function CycleOrb({ cycleLength, segments, day, phase, today = new Date(), scaled = false, className }: CycleOrbProps) {
  const uid = useId().replace(/:/g, '');
  const hasDay = day !== undefined && !!phase;
  const perDay = 360 / cycleLength;
  const level = hasDay ? Math.min(1, Math.max(0.07, day / cycleLength)) : 0.05;

  // the liquid fills up from empty when the page opens, and moves to the new level whenever the day changes
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = window.setTimeout(() => setShown(level), 80);
    return () => window.clearTimeout(t);
  }, [level]);

  const key: PhaseKey = phase?.key ?? 'period';
  const color = PHASE_COLOR[key];
  const waveY = DISC_TOP + (1 - shown) * DISC_H - WAVE_AMP;
  const label = hasDay ? `Day ${day} of ${cycleLength}, ${phase.label}` : 'Your cycle ring, waiting for your first period';

  return (
    <div className={className}>
      <div
        data-cycle-orb
        data-orb-level={hasDay ? level.toFixed(3) : '0'}
        className="relative mx-auto aspect-square w-full"
        // scaled: the words are sized in cqw (a share of THIS box's width), so they fit the disc at whatever size the card gives the orb
        style={scaled ? { containerType: 'inline-size' } : undefined}
      >
        <svg viewBox={`${C - FRAME} ${C - FRAME} ${FRAME * 2} ${FRAME * 2}`} className="absolute inset-0 h-full w-full" role="img" aria-label={label}>
          <defs>
            <clipPath id={`${uid}-clip`}><circle cx={C} cy={C} r={R_DISC - 1.5} /></clipPath>
            <radialGradient id={`${uid}-disc`} cx="50%" cy="40%" r="70%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#FFF1EC" />
            </radialGradient>
          </defs>

          {/* arcs: the faint track is the whole cycle, the bright part is how far you have come */}
          {segments.map(s => {
            const a0 = (s.start - 1) * perDay + 1.2;
            const a1 = s.end * perDay - 1.2;
            const passed = hasDay ? Math.max(0, Math.min(day - s.start + 1, s.end - s.start + 1)) : 0;
            const aDone = (s.start - 1) * perDay + passed * perDay - 1.2;
            return (
              <g key={s.key}>
                <path d={arc(a0, a1)} fill="none" stroke={PHASE_COLOR[s.key]} strokeOpacity={0.28} strokeWidth={ARC_W} />
                {passed > 0 && <path d={arc(a0, Math.max(a0 + 0.1, aDone))} fill="none" stroke={PHASE_COLOR[s.key]} strokeWidth={ARC_W} className="orb-arc" />}
              </g>
            );
          })}

          {/* the disc and its liquid */}
          <circle cx={C} cy={C} r={R_DISC} fill={`url(#${uid}-disc)`} stroke="#EDD0C8" strokeWidth={1.5} />
          <g clipPath={`url(#${uid}-clip)`}>
            <g className="orb-level" style={{ transform: `translateY(${waveY}px)` }}>
              <g transform={`translate(${C - R_DISC} 0)`}>
                <path d={WAVE_BACK} className="orb-wave orb-wave-back orb-fade" style={{ fill: color, fillOpacity: 0.3 }} />
                <path d={WAVE_FRONT} className="orb-wave orb-wave-front orb-fade" style={{ fill: color, fillOpacity: 0.55 }} />
              </g>
            </g>
          </g>
          <circle cx={C} cy={C} r={R_DISC} fill="none" stroke="#fff" strokeOpacity={0.9} strokeWidth={2} />
        </svg>

        {/* the words in the middle (real text, so they stay sharp) */}
        <div className="absolute flex flex-col items-center justify-center text-center" style={{ inset: `${TEXT_INSET}%` }}>
          {hasDay ? (
            <>
              <p data-orb-date className="text-[9px] font-semibold leading-none text-[#6E4048] sm:text-xs" style={scaled ? { fontSize: 'max(9px, 6cqw)' } : undefined}>{format(today, 'EEE, d MMM')}</p>
              <p data-orb-phase className="mt-1 text-[10px] font-bold leading-none sm:mt-1.5 sm:text-sm" style={{ color: PHASE_TEXT[key], ...(scaled ? { fontSize: 'max(10px, 6.6cqw)', marginTop: '2.6cqw' } : {}) }}>{phase.label}</p>
              <p data-orb-day className="mt-0.5 font-serif text-[30px] font-bold leading-[1.05] text-foreground sm:mt-1 sm:text-[54px]" style={scaled ? { fontSize: 'max(30px, 21cqw)', marginTop: '1.2cqw' } : undefined}>{day}</p>
              <p className="text-[8px] font-bold leading-none tracking-[0.22em] text-[#6E4048] sm:text-[11px]" style={scaled ? { fontSize: 'max(8px, 5.2cqw)' } : undefined}>DAY</p>
            </>
          ) : (
            <>
              <p className="text-[9px] font-semibold leading-none text-[#6E4048] sm:text-xs">{format(today, 'EEE, d MMM')}</p>
              <p className="mt-1.5 font-serif text-sm font-bold leading-tight text-foreground sm:mt-2 sm:text-xl">Start here</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
