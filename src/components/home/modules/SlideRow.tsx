import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePrefersReducedMotion } from './fx';

/**
 * A row of small things (chips) that slides sideways whenever it is wider than the screen. Every way people move
 * around works: swipe with a finger or a trackpad, drag it with the mouse, tap the arrows, or tab through it with the
 * keyboard (focus scrolls the chip into view). A soft fade at an edge, and an arrow on a computer, shows there is more
 * to slide to. Nothing is drawn when everything already fits.
 */
export function SlideRow({ children, label, className }: { children: ReactNode; label: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = usePrefersReducedMotion();
  const [more, setMore] = useState({ left: false, right: false });
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; scroll: number; moved: boolean } | null>(null);
  const swallowClick = useRef(false);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const next = { left: el.scrollLeft > 2, right: el.scrollLeft < max - 2 };
    setMore(prev => (prev.left === next.left && prev.right === next.right ? prev : next));
  }, []);

  // re-measure when the row, or what is in it, changes size (a new chip appears, the window is resized)
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    Array.from(el.children).forEach(c => ro.observe(c));
    const mo = new MutationObserver(() => { Array.from(el.children).forEach(c => ro.observe(c)); measure(); });
    mo.observe(el, { childList: true });
    return () => { ro.disconnect(); mo.disconnect(); };
  }, [measure]);

  const slideBy = (dir: -1 | 1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * Math.max(120, el.clientWidth * 0.7), behavior: reduce ? 'auto' : 'smooth' });
  };

  // a mouse can drag the row (a finger already scrolls it natively)
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || e.pointerType !== 'mouse' || e.button !== 0 || el.scrollWidth <= el.clientWidth) return;
    drag.current = { x: e.clientX, scroll: el.scrollLeft, moved: false };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    const d = drag.current;
    if (!el || !d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 5) return; // a plain click on a chip is not a drag
    if (!d.moved) {
      d.moved = true;
      setDragging(true);
      el.setPointerCapture(e.pointerId);
    }
    el.scrollLeft = d.scroll - dx;
  };
  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved) {
      swallowClick.current = true; // the click that ends a drag must not also pick the chip under the pointer
      window.setTimeout(() => { swallowClick.current = false; }, 0);
      try { ref.current?.releasePointerCapture(e.pointerId); } catch { /* already released */ }
    }
    setDragging(false);
  };

  const fade = 28;
  const mask = more.left || more.right
    ? `linear-gradient(to right, ${more.left ? `transparent 0, #000 ${fade}px` : '#000 0'}, ${more.right ? `#000 calc(100% - ${fade}px), transparent 100%` : '#000 100%'})`
    : undefined;

  const arrow = (side: 'left' | 'right') => (
    <button
      type="button"
      tabIndex={-1}
      aria-label={side === 'left' ? 'Slide left' : 'Slide right'}
      data-slide={side}
      onClick={() => slideBy(side === 'left' ? -1 : 1)}
      className={cn(
        'absolute top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-border bg-white text-foreground shadow-soft transition hover:bg-accent active:scale-90 md:grid',
        side === 'left' ? '-left-2' : '-right-2'
      )}
    >
      {side === 'left' ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
    </button>
  );

  return (
    <div className={cn('relative', className)} data-slide-row data-more-left={more.left} data-more-right={more.right}>
      <div
        ref={ref}
        role="group"
        aria-label={label}
        onScroll={measure}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={e => { if (swallowClick.current) { e.preventDefault(); e.stopPropagation(); } }}
        style={{ WebkitMaskImage: mask, maskImage: mask }}
        className={cn(
          'flex gap-2 overflow-x-auto overscroll-x-contain px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          (more.left || more.right) && 'md:cursor-grab',
          dragging && 'cursor-grabbing select-none'
        )}
      >
        {children}
      </div>
      {more.left && arrow('left')}
      {more.right && arrow('right')}
    </div>
  );
}
