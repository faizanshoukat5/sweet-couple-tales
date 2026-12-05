import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, WheelEvent } from "react";
import { useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { features } from "./FeatureIllustrations";
import "./AnimatedFeatures.css";

/**
 * "Everything You Need for Your Love Story": a row of feature cards that drifts sideways on its own,
 * looping forever with no gap. It stops while the visitor hovers, touches, drags or uses the keyboard,
 * while it is off screen, and when they press pause. Swiping, scrolling and the arrows still work, and
 * visitors who prefer reduced motion get a row that stays still.
 *
 * It works by scrolling a normal scrollable row a little each frame. The cards are listed twice, and
 * whenever the scroll position passes the end of the first set it quietly jumps back by exactly one set,
 * which looks identical, so the loop never ends.
 *
 * The elaborate version (centre-focus carousel, flip-to-try demos, names) is kept, unused, in
 * AnimatedFeaturesShowcase.tsx.
 */

const SPEED = 48; // how far the cards drift, in px per second
const GAP = 24; // px, matches gap-6 on the row

function Features() {
  const reduce = !!useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const setW = useRef(0); // width of one full set of cards, in scroll pixels
  const viewW = useRef(0); // width of the visible row
  const pos = useRef(0); // where the drift thinks the scroll position is (keeps fractions)
  const lastSet = useRef(0); // the position the browser actually accepted last frame
  const wasRunning = useRef(false);
  const idleTimer = useRef(0);
  // Everything that can stop the drift. Kept in a ref so the animation loop never has to restart.
  const flags = useRef({ hover: false, kb: false, held: false, visible: false, paused: false, until: 0 });
  const [paused, setPaused] = useState(false);

  // Measure one set of cards and, the first time, start at the second set so the visitor can scroll back too.
  const measure = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const cards = el.querySelectorAll<HTMLElement>("[data-feature-card]");
    if (cards.length < features.length * 2) return;
    const first = setW.current === 0;
    setW.current = cards[features.length].offsetLeft - cards[0].offsetLeft;
    viewW.current = el.clientWidth;
    if (first) {
      el.scrollLeft = setW.current;
      pos.current = el.scrollLeft;
      lastSet.current = el.scrollLeft;
    }
  }, []);

  // Keep the scroll position inside the stretch where there is always plenty of content on both sides.
  const normalise = useCallback(() => {
    const el = trackRef.current;
    const W = setW.current;
    if (!el || !W) return;
    const lo = Math.min(viewW.current, W / 3);
    let sl = el.scrollLeft;
    if (sl < lo) sl += W;
    else if (sl > W + lo) sl -= W;
    else return;
    el.scrollLeft = sl; // identical content, so this jump cannot be seen
    pos.current = sl;
    lastSet.current = el.scrollLeft;
  }, []);

  useLayoutEffect(() => {
    measure();
  }, [measure]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      measure();
      normalise();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure, normalise]);

  // Only drift while the section is actually on screen.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      flags.current.visible = entry.isIntersecting;
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The drift itself.
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - last) / 1000;
      last = now;
      const f = flags.current;
      const run = !reduce && f.visible && !f.paused && !f.hover && !f.kb && !f.held && now > f.until && setW.current > 0;
      if (run) {
        // pick up from wherever the visitor left it (arrows, swipes, scrolling)
        if (!wasRunning.current || Math.abs(el.scrollLeft - lastSet.current) > 2) pos.current = el.scrollLeft;
        pos.current += SPEED * dt;
        const lo = Math.min(viewW.current, setW.current / 3);
        if (pos.current > setW.current + lo) pos.current -= setW.current;
        el.scrollLeft = pos.current;
        lastSet.current = el.scrollLeft;
      }
      wasRunning.current = run;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduce]);

  useEffect(() => () => window.clearTimeout(idleTimer.current), []);

  // Hold the drift for a moment after the visitor does something, so it never fights a swipe or a smooth scroll.
  const holdFor = (ms: number) => {
    flags.current.until = performance.now() + ms;
  };

  const scrollByCard = useCallback(
    (dir: 1 | -1) => {
      const el = trackRef.current;
      if (!el) return;
      const card = el.querySelector<HTMLElement>("[data-feature-card]");
      el.scrollBy({ left: dir * ((card?.offsetWidth ?? 320) + GAP), behavior: reduce ? "auto" : "smooth" });
      holdFor(1600);
    },
    [reduce],
  );

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      scrollByCard(1);
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      scrollByCard(-1);
    }
  };

  // When the row has been still for a moment, tidy the position (an invisible jump, see above).
  const onScroll = () => {
    window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => {
      if (!flags.current.held) normalise();
    }, 160);
  };

  const togglePause = () => {
    const next = !paused;
    flags.current.paused = next;
    setPaused(next);
  };

  const edgeFade = "linear-gradient(to right, transparent 0, #000 56px, #000 calc(100% - 56px), transparent 100%)";

  const arrowBtn =
    "grid h-12 w-12 place-items-center rounded-full bg-white text-[#B73158] shadow-[0_10px_24px_-10px_rgba(160,43,75,0.55)] transition duration-200 hover:scale-110 hover:bg-[#B73158] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B73158]";

  return (
    <section ref={sectionRef} className="dusk-backdrop relative overflow-hidden pb-28 pt-56 text-[#4A2330]">
      {/* slow-moving rosy glows */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="dusk-glow dusk-glow-a" />
        <div className="dusk-glow dusk-glow-b" />
        <div className="dusk-glow dusk-glow-c" />
      </div>

      <div className="container relative mx-auto px-4">
        <div className="mb-16 text-center animate-fade-in">
          <h2 className="mb-6 font-serif text-4xl font-bold text-[#4A2330] lg:text-5xl">
            Everything You Need for Your
            <span className="block bg-gradient-to-r from-[#A02B4B] via-[#B8325A] to-[#C93A5E] bg-clip-text text-transparent">Love Story</span>
          </h2>
          <p className="mx-auto max-w-3xl text-xl leading-relaxed text-[#66283A]">
            CoupleConnect provides all the tools you need to document,
            organize,
            <br className="hidden sm:block" /> and treasure your relationship's
            most beautiful moments.
          </p>
        </div>

        <div
          onPointerEnter={(e: ReactPointerEvent) => {
            if (e.pointerType === "mouse") flags.current.hover = true;
          }}
          onPointerLeave={() => {
            flags.current.hover = false;
          }}
          onFocus={(e) => {
            flags.current.kb = e.target.matches(":focus-visible");
          }}
          onBlur={() => {
            flags.current.kb = false;
          }}
        >
          {/* Feature cards: they drift on their own; swipe, scroll or use the arrows to take over */}
          <div
            ref={trackRef}
            role="region"
            aria-roledescription="carousel"
            aria-label="CoupleConnect features"
            tabIndex={0}
            onKeyDown={onKeyDown}
            onScroll={onScroll}
            onWheel={(e: WheelEvent) => {
              if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) holdFor(1500);
            }}
            onTouchStart={() => {
              flags.current.held = true;
            }}
            onTouchEnd={() => {
              flags.current.held = false;
              holdFor(2500);
            }}
            onTouchCancel={() => {
              flags.current.held = false;
              holdFor(2500);
            }}
            style={{ maskImage: edgeFade, WebkitMaskImage: edgeFade }}
            className="flex gap-6 overflow-x-auto px-1 pb-8 pt-5 outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {/* the cards are listed twice so the loop can wrap around; the second set is hidden from screen readers */}
            {[0, 1].flatMap((copy) =>
              features.map((feature) => (
                <Card
                  key={`${copy}-${feature.title}`}
                  data-feature-card
                  aria-hidden={copy === 1 ? true : undefined}
                  className="group w-[84%] min-w-[260px] max-w-[360px] shrink-0 overflow-hidden border-border/50 bg-card transition-all duration-300 hover:-translate-y-2 hover:shadow-romantic sm:w-[340px]"
                >
                  <CardHeader className="pb-4 text-center">
                    <div className="mb-4 flex h-24 items-center justify-center">{feature.illustration}</div>
                    <CardTitle className="font-serif text-xl text-foreground">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-center leading-relaxed text-muted-foreground">{feature.description}</p>
                  </CardContent>
                </Card>
              )),
            )}
          </div>

          {/* Controls */}
          <div className="mt-2 flex items-center justify-center gap-5">
            <button type="button" className={arrowBtn} onClick={() => scrollByCard(-1)} aria-label="Previous features">
              <ChevronLeft className="h-6 w-6" />
            </button>
            {!reduce && (
              <button
                type="button"
                onClick={togglePause}
                aria-pressed={paused}
                aria-label={paused ? "Play automatic scrolling" : "Pause automatic scrolling"}
                className="grid h-10 w-10 place-items-center rounded-full bg-white/70 text-[#B73158] transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B73158]"
              >
                {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
            )}
            <button type="button" className={arrowBtn} onClick={() => scrollByCard(1)} aria-label="Next features">
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Features;
