import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import '@/components/Burst.css';

/** true when the visitor asked their system for less motion: bursts, spins and flips then skip straight to the result */
export function usePrefersReducedMotion(): boolean {
  const [reduce, setReduce] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setReduce(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduce;
}

export const HEART_SET = ['\u{1F496}', '\u{1F495}', '\u{1F497}', '✨'];
export const CONFETTI_SET = ['\u{1F496}', '✨', '\u{1F389}', '\u{1F495}', '⭐', '\u{1F338}'];

/** a quick pop of emoji from a point (percent of the nearest positioned parent); it removes itself when done */
export function EmojiBurst({ x, y, set = HEART_SET, count = 10, spread = 70, onDone }: { x: number; y: number; set?: string[]; count?: number; spread?: number; onDone?: () => void }) {
  const items = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.7;
        const d = spread * (0.55 + Math.random() * 0.6);
        return {
          dx: Math.cos(a) * d,
          dy: Math.sin(a) * d - spread * 0.25,
          e: set[i % set.length],
          s: 0.8 + Math.random() * 0.7,
          rot: (Math.random() - 0.5) * 90,
          delay: Math.random() * 0.1,
        };
      }),
    [count, set, spread]
  );
  useEffect(() => {
    const t = window.setTimeout(() => onDone?.(), 1400);
    return () => window.clearTimeout(t);
  }, [onDone]);
  return (
    <span aria-hidden data-burst className="pointer-events-none absolute z-20" style={{ left: `${x}%`, top: `${y}%` }}>
      {items.map((p, i) => (
        <i
          key={i}
          className="feature-burst-p"
          style={{ '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, '--s': p.s, '--rot': `${p.rot}deg`, animationDelay: `${p.delay}s` } as CSSProperties}
        >
          {p.e}
        </i>
      ))}
    </span>
  );
}

/** state for one burst at a time: `fire(x, y)` pops it, `node` renders it (put it inside a `relative` parent) */
export function useEmojiBurst(set: string[] = HEART_SET, count = 10) {
  const reduce = usePrefersReducedMotion();
  const [b, setB] = useState<{ id: number; x: number; y: number } | null>(null);
  const node = b && !reduce ? <EmojiBurst key={b.id} x={b.x} y={b.y} set={set} count={count} onDone={() => setB(null)} /> : null;
  const fire = (x = 50, y = 40) => { if (!reduce) setB({ id: Date.now(), x, y }); };
  return { fire, node };
}
