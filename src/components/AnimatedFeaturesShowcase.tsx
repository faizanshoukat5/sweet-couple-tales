/**
 * The elaborate version of the features section: centre-focus carousel, flip-to-try demos, names, background effects.
 * It is NOT used on the home page right now (Index.tsx imports the simple AnimatedFeatures.tsx).
 * To bring it back, import this file instead of ./AnimatedFeatures in src/pages/Index.tsx.
 */
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, Pause, Play, Sparkles } from 'lucide-react';
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { DEFAULT_ME, DEFAULT_PARTNER, DemoStage, FEATURE_BACKS, NAME_MAX, NAMES_KEY, readNames } from "./FeatureDemos";
import type { Names } from "./FeatureDemos";
import './AnimatedFeatures.css';
import './AnimatedFeaturesShowcase.css';
import { features } from "./FeatureIllustrations";

const GAP = 24; // px, matches gap-6 on the track
const AUTOPLAY_MS = 5200; // how long each card stays centred before the next one slides in
const MAX_TILT = 7; // degrees of card tilt at the very edge of a card

// Emoji that drift up the background. Fixed values (not random) so the scene is the same on every visit.
// l = left %, s = size px, d = seconds per trip, t = start offset (negative = already mid-flight), x = sideways drift px
const FLOATERS = [
  { e: "💗", l: 4, s: 18, d: 19, t: -3, x: 18 },
  { e: "✨", l: 11, s: 14, d: 15, t: -9, x: -14 },
  { e: "💕", l: 18, s: 24, d: 24, t: -14, x: 22 },
  { e: "🌸", l: 26, s: 16, d: 21, t: -5, x: -20 },
  { e: "💖", l: 33, s: 20, d: 17, t: -11, x: 14 },
  { e: "✨", l: 41, s: 12, d: 14, t: -2, x: -10 },
  { e: "💗", l: 48, s: 26, d: 26, t: -17, x: 26 },
  { e: "⭐", l: 55, s: 14, d: 18, t: -8, x: -16 },
  { e: "💕", l: 62, s: 18, d: 22, t: -13, x: 18 },
  { e: "🌸", l: 69, s: 22, d: 25, t: -6, x: -24 },
  { e: "💖", l: 76, s: 16, d: 16, t: -10, x: 12 },
  { e: "✨", l: 83, s: 14, d: 20, t: -1, x: -12 },
  { e: "💗", l: 89, s: 24, d: 23, t: -15, x: 20 },
  { e: "💕", l: 95, s: 16, d: 19, t: -7, x: -18 },
];

const clampIndex = (i: number) => Math.max(0, Math.min(features.length - 1, i));

type Feature = (typeof features)[number];
type Cta = { label: string; onClick: () => void };

/**
 * One carousel card. The wrapper ("slide") carries the centre-focus scale/fade (driven by --d, set by
 * the carousel while it scrolls) and the pointer variables (--mx/--my/--rx/--ry) that the CSS turns into
 * tilt + a cursor-following glow. Everything is written straight to the element, so moving the mouse
 * never re-renders React.
 *
 * Clicking the centred card flips it: the back has a small working demo, three "how it works" steps and a
 * sign-up button.
 */
const FeatureCard = memo(function FeatureCard({
  feature,
  index,
  active,
  flipped,
  tilt,
  names,
  cta,
  nudge,
  peek,
  onSelect,
  onFlipBack,
  onPeekEnd,
}: {
  feature: Feature;
  index: number;
  active: boolean;
  flipped: boolean;
  tilt: boolean;
  names: Names;
  cta: Cta;
  nudge: boolean; // no card has been tried yet: make the "Try it live" button pulse
  peek: boolean; // play the one-off "this card turns over" hint
  onSelect: (index: number) => void;
  onFlipBack: () => void;
  onPeekEnd: () => void;
}) {
  const back = FEATURE_BACKS[feature.title];
  const slideRef = useRef<HTMLDivElement>(null);
  const tryRef = useRef<HTMLButtonElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const wasFlipped = useRef(false);
  const [round, setRound] = useState(0); // bumps on every flip so each visit starts with a fresh demo

  useEffect(() => {
    if (flipped) {
      setRound((r) => r + 1);
      onPeekEnd(); // a click in the middle of the "peek" hint takes over from it
      // level the card out right away so the demo's buttons are where the cursor expects them
      slideRef.current?.style.setProperty("--rx", "0deg");
      slideRef.current?.style.setProperty("--ry", "0deg");
      backRef.current?.focus({ preventScroll: true });
    } else if (wasFlipped.current && slideRef.current?.contains(document.activeElement)) {
      tryRef.current?.focus({ preventScroll: true });
    }
    wasFlipped.current = flipped;
  }, [flipped, onPeekEnd]);

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    const slide = e.currentTarget;
    if (slide.parentElement?.dataset.dragging === "true") return;
    const r = slide.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    slide.dataset.tilting = "true";
    slide.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
    slide.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
    if (tilt) {
      // no tilt on the back: its small buttons and inputs must hold still under the cursor
      const amount = flipped ? 0 : MAX_TILT;
      slide.style.setProperty("--ry", `${((x - 0.5) * 2 * amount).toFixed(2)}deg`);
      slide.style.setProperty("--rx", `${(-(y - 0.5) * 2 * amount).toFixed(2)}deg`);
    }
  };

  const onLeave = (e: ReactPointerEvent<HTMLDivElement>) => {
    const slide = e.currentTarget;
    delete slide.dataset.tilting;
    slide.style.setProperty("--rx", "0deg");
    slide.style.setProperty("--ry", "0deg");
    slide.style.setProperty("--mx", "50%");
    slide.style.setProperty("--my", "50%");
  };

  const fx = (
    <>
      <span aria-hidden className="feature-glow" />
      <span aria-hidden className="feature-edge" />
    </>
  );

  return (
    <div
      ref={slideRef}
      data-feature-card
      data-active={active}
      data-flipped={flipped}
      data-peek={peek}
      role="group"
      aria-roledescription="slide"
      aria-label={`${index + 1} of ${features.length}`}
      className={cn("feature-slide", nudge && "feature-pulse")}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onClick={() => onSelect(index)}
      onAnimationEnd={(e) => {
        if (e.animationName === "featurePeek") onPeekEnd();
      }}
    >
      <Card className="feature-tilt group border-0 bg-transparent shadow-none">
        <div className="feature-flipper">
          {/* front */}
          <div className="feature-face feature-face-front" aria-hidden={flipped}>
            {fx}
            <span aria-hidden className="feature-ring" />
            <CardHeader className="relative text-center pb-4">
              <div className="h-24 mb-4 flex items-center justify-center">
                {feature.illustration}
              </div>
              <CardTitle className="font-serif text-xl text-foreground">
                {feature.title}
              </CardTitle>
            </CardHeader>
            <CardContent className="relative flex flex-1 flex-col">
              <p className="mb-4 text-muted-foreground leading-relaxed text-center">
                {feature.description}
              </p>
              {back && (
                <button ref={tryRef} type="button" className="feature-try">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden /> Try it live
                </button>
              )}
            </CardContent>
          </div>

          {/* back: a tiny working demo */}
          {back && (
            <div className="feature-face feature-face-back" aria-hidden={!flipped}>
              {fx}
              <div className="relative flex h-full min-h-0 flex-col gap-2 p-4 text-[#4A2330]">
                <div className="flex items-center justify-between gap-2">
                  <button
                    ref={backRef}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onFlipBack();
                    }}
                    className="inline-flex items-center gap-0.5 rounded-full px-2 py-1 text-xs font-medium text-[#B73158] transition hover:bg-[#FFE1E6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B73158]"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden /> Back
                  </button>
                  <span className="truncate font-serif text-sm font-semibold max-[389px]:hidden">{feature.title}</span>
                </div>

                <DemoStage>
                  <back.Demo key={round} me={names.me} partner={names.partner} />
                </DemoStage>

                <ol className="space-y-0.5 text-xs text-[#66283A] max-[389px]:text-[11px]">
                  {back.steps.map((s, i) => (
                    <li key={s} className="flex items-center gap-2">
                      <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-[#B73158] text-[10px] font-semibold text-white">{i + 1}</span>
                      <span className="truncate">{s}</span>
                    </li>
                  ))}
                </ol>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#8A4A5C]">Go on, tap around ✨</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      cta.onClick();
                    }}
                    className="h-8 rounded-full bg-[#B73158] px-4 text-xs font-semibold text-white transition hover:bg-[#C93E66] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B73158]"
                  >
                    {cta.label} →
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
});

function Features() {
  const reduceMotion = !!useReducedMotion();
  const navigate = useNavigate();
  const { user } = useAuth();
  const regionRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef(0);
  const activeRef = useRef(0);
  const suppressClick = useRef(false);
  const drag = useRef({ id: -1, startX: 0, startLeft: 0, startIdx: 0, t0: 0, moved: false, zoom: 1 });

  const [active, setActive] = useState(0);
  const [flipped, setFlipped] = useState<number | null>(null); // which card is showing its back
  const [inView, setInView] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [kbFocus, setKbFocus] = useState(false);
  const [held, setHeld] = useState(false); // finger down or mouse drag in progress
  const [userPaused, setUserPaused] = useState(false);
  const [rawNames, setRawNames] = useState<Names>(readNames);
  const [everFlipped, setEverFlipped] = useState(false);
  const [peek, setPeek] = useState<number | null>(null);
  const peekDone = useRef(false);
  const spotRaf = useRef(0);

  // Names typed above the cards: shown in the heading and used inside the demos (defaults keep the demos friendly).
  const names = useMemo<Names>(
    () => ({ me: rawNames.me.trim() || DEFAULT_ME, partner: rawNames.partner.trim() || DEFAULT_PARTNER }),
    [rawNames],
  );
  const personal = rawNames.me.trim() !== "" && rawNames.partner.trim() !== "";
  const onName = (key: keyof Names) => (e: ChangeEvent<HTMLInputElement>) => {
    const next = { ...rawNames, [key]: e.target.value.slice(0, NAME_MAX) };
    setRawNames(next);
    try {
      localStorage.setItem(NAMES_KEY, JSON.stringify(next));
    } catch {
      /* storage can be blocked (private windows); the names just won't be remembered */
    }
  };

  const cta = useMemo<Cta>(
    () => ({
      label: "Let's Start",
      onClick: () => (user ? navigate("/dashboard") : navigate("/auth", { state: { tab: "signup" } })),
    }),
    [user, navigate],
  );

  const onPeekEnd = useCallback(() => setPeek(null), []);

  const getSlides = useCallback(
    () => Array.from(trackRef.current?.querySelectorAll<HTMLElement>("[data-feature-card]") ?? []),
    [],
  );

  // Work out which card is nearest the middle, and how far each one is from it (0 = centred, 1 = one card away or more).
  const update = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = 0;
    let bestDist = Infinity;
    getSlides().forEach((slide, i) => {
      const dist = Math.abs(slide.offsetLeft + slide.offsetWidth / 2 - mid);
      slide.style.setProperty("--d", Math.min(1, dist / (slide.offsetWidth + GAP)).toFixed(3));
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    });
    if (best !== activeRef.current) {
      activeRef.current = best;
      setActive(best);
    }
  }, [getSlides]);

  const queueUpdate = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      update();
    });
  }, [update]);

  useLayoutEffect(() => {
    update();
  }, [update]);

  useEffect(() => {
    const el = trackRef.current;
    const ro = new ResizeObserver(queueUpdate);
    if (el) ro.observe(el);
    window.addEventListener("resize", queueUpdate);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", queueUpdate);
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    };
  }, [queueUpdate]);

  // Only run the slideshow while the carousel is actually on screen.
  useEffect(() => {
    const el = regionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (flipped !== null) setEverFlipped(true);
  }, [flipped]);

  // Once, a moment after the cards come into view, the centred card turns a little to show that it flips.
  useEffect(() => {
    if (!inView || everFlipped || reduceMotion || peekDone.current) return;
    const t = window.setTimeout(() => {
      peekDone.current = true;
      setPeek(activeRef.current);
    }, 1500);
    return () => window.clearTimeout(t);
  }, [inView, everFlipped, reduceMotion]);

  useEffect(() => () => cancelAnimationFrame(spotRaf.current), []);

  // A soft spotlight follows the mouse across the section (position kept in %, so the page's CSS zoom doesn't matter).
  const onSectionMove = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse" || reduceMotion || spotRaf.current) return;
    const el = e.currentTarget;
    const { clientX, clientY } = e;
    spotRaf.current = requestAnimationFrame(() => {
      spotRaf.current = 0;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--sx", `${(((clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      el.style.setProperty("--sy", `${(((clientY - r.top) / r.height) * 100).toFixed(1)}%`);
      el.dataset.spot = "on";
    });
  };
  const onSectionLeave = (e: ReactPointerEvent<HTMLElement>) => {
    delete e.currentTarget.dataset.spot;
  };

  // A card that scrolls out of the middle turns back to its front.
  useEffect(() => {
    setFlipped(null);
  }, [active]);

  const goTo = useCallback(
    (i: number) => {
      const el = trackRef.current;
      const slide = getSlides()[clampIndex(i)];
      if (!el || !slide) return;
      el.scrollTo({
        left: slide.offsetLeft + slide.offsetWidth / 2 - el.clientWidth / 2,
        behavior: reduceMotion ? "auto" : "smooth",
      });
    },
    [getSlides, reduceMotion],
  );

  // Clicking a side card centres it; clicking the centred card turns it over (the Back button / Esc turn it back).
  const onSelect = useCallback(
    (i: number) => {
      if (suppressClick.current) return;
      if (i !== activeRef.current) goTo(i);
      else setFlipped((f) => (f === null ? i : f));
    },
    [goTo],
  );
  const onFlipBack = useCallback(() => setFlipped(null), []);

  // ---- mouse drag-to-swipe (touch already swipes natively) ----
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    // controls inside the demos (inputs, sliders, buttons) keep their own behaviour
    if ((e.target as HTMLElement).closest("input, textarea, select, button, label")) return;
    const el = e.currentTarget;
    drag.current = {
      id: e.pointerId,
      startX: e.clientX,
      startLeft: el.scrollLeft,
      startIdx: activeRef.current,
      t0: performance.now(),
      moved: false,
      // CSS zoom on the page makes screen pixels differ from scroll pixels; this keeps the card under the cursor.
      zoom: el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1,
    };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    const el = e.currentTarget;
    const dx = e.clientX - d.startX;
    if (!d.moved) {
      if (Math.abs(dx) < 6) return;
      d.moved = true;
      el.setPointerCapture(e.pointerId);
      el.style.scrollSnapType = "none";
      el.dataset.dragging = "true";
      setHeld(true);
    }
    el.scrollLeft = d.startLeft - dx / d.zoom;
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    d.id = -1;
    if (!d.moved) return;
    const el = e.currentTarget;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    el.style.scrollSnapType = "";
    delete el.dataset.dragging;
    setHeld(false);
    update();
    const dx = e.clientX - d.startX;
    let target = activeRef.current;
    // a quick flick moves one card even if the drag was short
    if (target === d.startIdx && Math.abs(dx) > 40 && performance.now() - d.t0 < 350) {
      target = clampIndex(d.startIdx + (dx < 0 ? 1 : -1));
    }
    goTo(target);
    suppressClick.current = true;
    setTimeout(() => {
      suppressClick.current = false;
    }, 0);
  };

  // Esc turns a flipped card back, wherever the keyboard focus happens to be (a button can vanish from under it).
  useEffect(() => {
    if (flipped === null) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFlipped(null);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [flipped]);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const k = e.key;
    // typing in a demo's text box, or moving a slider, must keep the arrow keys
    if ((e.target as HTMLElement).closest("input, textarea, select")) return;
    const target =
      k === "ArrowRight" ? activeRef.current + 1
      : k === "ArrowLeft" ? activeRef.current - 1
      : k === "Home" ? 0
      : k === "End" ? features.length - 1
      : null;
    if (target === null) return;
    e.preventDefault();
    goTo(target);
  };

  // ---- slideshow: the active dot fills up, and when it's full the next card slides in ----
  const autoplay = !reduceMotion && !userPaused && inView && !hovering && !kbFocus && !held && flipped === null;
  const advance = () => goTo(activeRef.current >= features.length - 1 ? 0 : activeRef.current + 1);

  const arrowBtn =
    "grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-[#B73158] shadow-[0_10px_24px_-10px_rgba(160,43,75,0.55)] transition duration-200 hover:scale-110 hover:bg-[#B73158] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B73158] disabled:pointer-events-none disabled:opacity-40 sm:h-12 sm:w-12";
  const nameInput =
    "h-9 min-w-0 flex-1 rounded-full bg-white/60 px-3 text-center text-sm text-[#4A2330] outline-none transition placeholder:text-[#4A2330]/55 hover:bg-white/80 focus:bg-white focus:ring-2 focus:ring-[#B73158]/40";

  return (
    <section
      className="feature-section dusk-backdrop relative overflow-hidden pb-28 pt-56 text-[#4A2330]"
      data-demo={flipped !== null}
      onPointerMove={onSectionMove}
      onPointerLeave={onSectionLeave}
    >
      {/* slow-moving rosy glows, hearts drifting up, and a spotlight that follows the mouse */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="dusk-glow dusk-glow-a" />
        <div className="dusk-glow dusk-glow-b" />
        <div className="dusk-glow dusk-glow-c" />
        <div className="feature-spot" />
        {FLOATERS.map((f, i) => (
          <i
            key={i}
            className="feature-float"
            style={{ left: `${f.l}%`, fontSize: f.s, animationDuration: `${f.d}s`, animationDelay: `${f.t}s`, "--drift": `${f.x}px` } as CSSProperties}
          >
            {f.e}
          </i>
        ))}
      </div>

      <div className="container relative mx-auto px-4">
        <div className="text-center mb-12 animate-fade-in">
          <div className="mb-5 flex justify-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/70 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#A02B4B] shadow-[0_8px_24px_-14px_rgba(160,43,75,0.7)] ring-1 ring-white/80 backdrop-blur-sm">
              <span className="relative flex h-2 w-2" aria-hidden>
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#B73158] opacity-70 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#B73158]" />
              </span>
              Try it live · No sign-up needed
            </span>
          </div>
          <h2 className="font-serif text-4xl lg:text-5xl font-bold text-[#4A2330] mb-6">
            Everything You Need for {personal ? "" : "Your"}
            <span className="block text-balance bg-gradient-to-r from-[#A02B4B] via-[#B8325A] to-[#C93A5E] bg-clip-text pb-1 text-transparent">
              {personal ? `${rawNames.me.trim()} & ${rawNames.partner.trim()}'s Love Story` : "Love Story"}
            </span>
          </h2>
          <p className="text-xl text-[#66283A] max-w-3xl mx-auto leading-relaxed">
            CoupleConnect provides all the tools you need to document,
            organize,
            <br className="hidden sm:block" /> and treasure your relationship's
            most beautiful moments.
          </p>

          {/* make it yours: names are only used on this page, and only kept in this browser */}
          <div className="mx-auto mt-8 max-w-md">
            <p className="mb-2 text-sm font-medium text-[#66283A]">✨ Make it yours — add your names</p>
            <div className="flex items-center gap-1 rounded-full bg-white/55 p-1 shadow-[0_10px_30px_-18px_rgba(160,43,75,0.6)] ring-1 ring-white/70 backdrop-blur-sm">
              <input aria-label="Your name" className={nameInput} placeholder={DEFAULT_ME} maxLength={NAME_MAX} value={rawNames.me} onChange={onName("me")} autoComplete="off" />
              <span aria-hidden className="text-lg">💕</span>
              <input aria-label="Your partner's name" className={nameInput} placeholder={DEFAULT_PARTNER} maxLength={NAME_MAX} value={rawNames.partner} onChange={onName("partner")} autoComplete="off" />
            </div>
          </div>
        </div>

        {/* Feature cards: the middle card is in focus. Drag, swipe, scroll, use the arrows / dots, or just let it play. Click the middle card to try the feature. */}
        <div
          ref={regionRef}
          className="relative"
          onPointerEnter={(e) => e.pointerType === "mouse" && setHovering(true)}
          onPointerLeave={() => setHovering(false)}
          onFocus={(e) => setKbFocus(e.target.matches(":focus-visible"))}
          onBlur={() => setKbFocus(false)}
        >
          {/* a warm stage light that breathes behind the cards, and glows brighter while a demo is open */}
          <div aria-hidden className="feature-stage" />
          <div
            ref={trackRef}
            role="region"
            aria-roledescription="carousel"
            aria-label="CoupleConnect features"
            tabIndex={0}
            onKeyDown={onKeyDown}
            onScroll={queueUpdate}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onTouchStart={() => setHeld(true)}
            onTouchEnd={() => setHeld(false)}
            onTouchCancel={() => setHeld(false)}
            className="feature-track relative flex snap-x snap-mandatory gap-6 overflow-x-auto pb-10 pt-8 outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {features.map((feature, index) => (
              <FeatureCard
                key={feature.title}
                feature={feature}
                index={index}
                active={index === active}
                flipped={index === flipped}
                tilt={!reduceMotion}
                names={names}
                cta={cta}
                nudge={!everFlipped}
                peek={index === peek}
                onSelect={onSelect}
                onFlipBack={onFlipBack}
                onPeekEnd={onPeekEnd}
              />
            ))}
          </div>

          {/* Controls */}
          <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-3 sm:gap-x-5">
            <button type="button" className={arrowBtn} onClick={() => goTo(active - 1)} disabled={active === 0} aria-label="Previous feature">
              <ChevronLeft className="h-6 w-6" />
            </button>

            <div role="group" aria-label="Choose a feature" className="flex items-center">
              {features.map((feature, i) => (
                <button
                  key={feature.title}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={`Show ${feature.title}`}
                  aria-current={i === active ? "true" : undefined}
                  className="group grid h-6 place-items-center px-[2px] outline-none sm:px-[3px]"
                >
                  <span
                    className={cn(
                      "relative block h-2 overflow-hidden rounded-full transition-[width,background-color] duration-300 group-focus-visible:ring-2 group-focus-visible:ring-[#B73158] group-focus-visible:ring-offset-1",
                      i === active ? "w-6 bg-[#A02B4B]/25 sm:w-8" : "w-2 bg-[#A02B4B]/30 group-hover:bg-[#A02B4B]/60",
                    )}
                  >
                    {i === active && (
                      <span
                        key={active}
                        className="feature-dot-fill"
                        data-static={reduceMotion || userPaused ? "" : undefined}
                        style={{
                          animationDuration: `${AUTOPLAY_MS}ms`,
                          animationPlayState: autoplay ? "running" : "paused",
                        }}
                        onAnimationEnd={(e) => {
                          if (e.animationName === "featureDotFill") advance();
                        }}
                      />
                    )}
                  </span>
                </button>
              ))}
            </div>

            <button type="button" className={arrowBtn} onClick={() => goTo(active + 1)} disabled={active === features.length - 1} aria-label="Next feature">
              <ChevronRight className="h-6 w-6" />
            </button>

            {!reduceMotion && (
              <button
                type="button"
                onClick={() => setUserPaused((p) => !p)}
                aria-pressed={userPaused}
                aria-label={userPaused ? "Play automatic slideshow" : "Pause automatic slideshow"}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/70 text-[#B73158] transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B73158]"
              >
                {userPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default Features;
