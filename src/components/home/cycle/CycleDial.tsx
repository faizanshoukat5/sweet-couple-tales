import { ovulationDay, type PhaseKey, type PhaseSegment } from '@/lib/cyclePhases';

/** Phase colours: warm sunset tones, told apart by hue AND lightness (deep rose / peach / gold / dusty rose). */
export const PHASE_COLOR: Record<PhaseKey, string> = {
  period: '#B73158',
  follicular: '#F7B79A',
  fertile: '#F2A93B',
  luteal: '#D88CA0',
};
/** pale tints for chips and rows */
export const PHASE_TINT: Record<PhaseKey, string> = {
  period: '#FBE3E8',
  follicular: '#FFEEE5',
  fertile: '#FFF1D6',
  luteal: '#F9E4EA',
};

const CX = 110;
const CY = 110;
const R = 88;
const STROKE = 18;

const polar = (deg: number, r = R) => {
  const a = (deg * Math.PI) / 180;
  return [CX + r * Math.sin(a), CY - r * Math.cos(a)] as const;
};

function arc(a0: number, a1: number) {
  const [x0, y0] = polar(a0);
  const [x1, y1] = polar(a1);
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${R} ${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

interface CycleDialProps {
  cycleLength: number;
  segments: PhaseSegment[];
  /** 1-based; omit for the empty "no data yet" ring */
  day?: number;
  phase?: PhaseSegment;
  className?: string;
  /** hide the numbers in the middle (used by the small hub version) */
  compact?: boolean;
}

/** The cycle as a ring: one arc per phase, a marker on today. */
export function CycleDial({ cycleLength, segments, day, phase, className, compact = false }: CycleDialProps) {
  const perDay = 360 / cycleLength;
  // round end caps stick out by half the stroke, so each arc is pulled in by that much plus a small gap
  const capDeg = (STROKE / 2 / R) * (180 / Math.PI);
  const markerDeg = day ? (day - 0.5) * perDay : 0;
  const [mx, my] = polar(markerDeg);
  const [ox, oy] = polar((ovulationDay(cycleLength) - 0.5) * perDay);
  const color = phase ? PHASE_COLOR[phase.key] : '#B73158';

  return (
    <svg
      viewBox="0 0 220 220"
      className={className}
      role="img"
      aria-label={day && phase ? `Day ${day} of ${cycleLength}, ${phase.label}` : 'Cycle ring'}
    >
      {/* soft track */}
      <circle cx={CX} cy={CY} r={R} fill="none" stroke="rgb(183 49 88 / 0.07)" strokeWidth={STROKE + 8} />

      {segments.map(s => {
        const a0 = (s.start - 1) * perDay;
        const a1 = s.end * perDay;
        const span = a1 - a0;
        const trim = Math.min(capDeg + 2.5, span * 0.3);
        const roomy = span - 2 * trim > 3;
        return (
          <path
            key={s.key}
            d={roomy ? arc(a0 + trim, a1 - trim) : arc(a0 + 1, a1 - 1)}
            fill="none"
            stroke={PHASE_COLOR[s.key]}
            strokeWidth={STROKE}
            strokeLinecap={roomy ? 'round' : 'butt'}
          />
        );
      })}

      {/* estimated ovulation: a small bright dot on the ring */}
      {day !== undefined && <circle cx={ox} cy={oy} r={3.2} fill="#fff" opacity={0.95} />}

      {/* today */}
      {day !== undefined && (
        <g>
          <circle cx={mx} cy={my} r={14} fill="#fff" style={{ filter: 'drop-shadow(0 3px 5px rgb(74 35 48 / 0.28))' }} />
          <circle cx={mx} cy={my} r={6.5} fill={color} />
        </g>
      )}

      {!compact && day !== undefined && phase && (
        <g textAnchor="middle" fill="#4A2330">
          <text x={CX} y={CY - 26} fontSize="12" fontWeight="700" letterSpacing="2.2" fill="#82525A">DAY</text>
          <text x={CX} y={CY + 22} fontSize="62" fontWeight="700" fontFamily="'Playfair Display', serif">{day}</text>
          <text x={CX} y={CY + 47} fontSize="14.5" fontWeight="600" fill={phase.key === 'fertile' ? '#9A6410' : color}>{phase.label}</text>
        </g>
      )}
      {compact && day !== undefined && (
        <g textAnchor="middle" fill="#4A2330">
          <text x={CX} y={CY + 22} fontSize="62" fontWeight="700" fontFamily="'Playfair Display', serif">{day}</text>
        </g>
      )}
    </svg>
  );
}

export function PhaseLegend({ segments }: { segments: PhaseSegment[] }) {
  return (
    <ul className="flex flex-wrap justify-center gap-x-2.5 gap-y-1 sm:gap-x-4 sm:gap-y-1.5">
      {segments.map(s => (
        <li key={s.key} className="flex items-center gap-1 text-[10px] font-medium text-muted-foreground sm:gap-1.5 sm:text-xs">
          <span className="h-2 w-2 rounded-full sm:h-2.5 sm:w-2.5" style={{ background: PHASE_COLOR[s.key] }} aria-hidden />
          {s.label}
        </li>
      ))}
    </ul>
  );
}
