import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  cubicBezier,
  type MotionValue,
} from 'framer-motion';
import { useAuth } from '@/hooks/useAuth';
import { useMediaQuery } from '@/components/home/useMediaQuery';
import originalPhoto from '@/assets/hero-romantic.jpg';
import platePhoto from '@/assets/hero/couple-plate.jpg';
import boyCutout from '@/assets/hero/couple-boy.png';
import girlCutout from '@/assets/hero/couple-girl.png';

/**
 * Scroll-driven hero.
 *
 * The sunset photo is the full-bleed background. The couple in it has been cut
 * out into two layers (boy / girl) over an "empty" background plate. As the
 * visitor scrolls, the two walk in from opposite edges and meet at the exact
 * spot they occupy in the original photo, where the untouched original fades
 * in over them, so the resting state is pixel-identical to the source image.
 *
 * All layers are positioned in the photo's own 1280x720 coordinate space, so
 * they stay locked to the background at every viewport size.
 */

// ---- photo geometry (source pixels of hero-romantic.jpg) -----------------
const SRC_W = 1280;
const SRC_H = 720;
const BOY = { x: 481, y: 311, w: 112 };
// (her layer carries 10px of extra room on the left so the reaching arm and hand are whole, not cut off: x 574 = 584 - 10, w 141 = 131 + 10)
const GIRL = { x: 574, y: 325, w: 141 };
const HANDS = { x: 586, y: 493 };
const SUN = { x: 767, y: 364 };
const px = (v: number, total: number) => `${(v / total) * 100}%`;
// The scene is shifted so the couple's clasped hands sit exactly on the screen's vertical centre line.
const HANDS_X_PCT = (HANDS.x / SRC_W) * 100;
// The scene is anchored to the bottom of the stage (dropped 2% below it as overscan), so the
// couple's feet stay in view at every aspect ratio; only sky is ever cropped.
const SCENE_DROP = '2%';
// Always-on grade: a touch brighter and more vivid for a youthful, energetic feel.
const SCENE_GRADE = 'brightness(1.05) saturate(1.16)';

// ---- scroll timeline (0 = top of hero track, 1 = end) --------------------
const T = {
  titleOut: [0.04, 0.22],
  walk: [0.12, 0.68],
  reveal: [0.66, 0.76],
  closeIn: [0.74, 0.86],
  // the photo softens into a blurred backdrop as "Two paths. One story." arrives
  blur: [0.72, 0.86],
} as const;

// React 18 only knows the lowercase attribute, and its types don't declare it yet.
const highPriority = { fetchpriority: 'high' } as Record<string, string>;

const walkEase = cubicBezier(0.25, 0.6, 0.35, 1);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

// How the scroll is smoothed. Desktop: over-damped and slow on purpose, so wheel notches glide. A phone is different: a
// thumb swipe already has its own momentum, so heavy smoothing only makes the picture trail behind the finger. It follows
// closely there, and the track is about half as long (see the section's height below), so the whole walk takes roughly two
// swipes instead of five.
const SPRING_DESKTOP = { stiffness: 70, damping: 26, mass: 0.8, restDelta: 0.0004 } as const;
const SPRING_PHONE = { stiffness: 240, damping: 34, mass: 0.6, restDelta: 0.0004 } as const;
/** phones and small tablets (matches Tailwind's `md` breakpoint, where the class below switches the track length) */
const PHONE_QUERY = '(max-width: 767px)';
// (Short screens, a phone on its side or a very small phone, use `[@media(max-height:560px)]:` classes below: the intro copy
// gets smaller so it never runs into the scroll cue. They are written out in full because Tailwind only finds whole class names.)

// ---- palette (checked against the sky tones for WCAG contrast) -----------
// ink #4A2330  button rose #B73158  caption #66283A  accent #A02B4B  cream #FFF3E8
const btnPrimary =
  'rounded-full bg-[#B73158] px-5 py-3 text-[15px] font-semibold text-white shadow-[0_14px_30px_-12px_rgba(183,49,88,0.6)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#C93E66] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B73158] sm:px-7 sm:py-3.5 sm:text-base';
const btnGhost =
  'rounded-full border border-[#4A2330]/30 bg-[#FFF3E8]/60 px-5 py-3 text-[15px] font-semibold text-[#4A2330] backdrop-blur-sm transition duration-200 hover:-translate-y-0.5 hover:bg-[#FFF3E8]/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A2330] sm:px-7 sm:py-3.5 sm:text-base';
const captionShadow = '[text-shadow:0_1px_16px_rgba(255,238,220,0.75)]';

type Cta = { startLabel: string; secondaryLabel: string; onStart: () => void; onSecondary: () => void };

function useCta(): Cta {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  return {
    startLabel: "Let's Start",
    secondaryLabel: user ? 'Sign Out' : 'Sign In',
    // New visitors land straight on the Sign Up tab; signed-in visitors go to their dashboard.
    onStart: () => (user ? navigate('/dashboard') : navigate('/auth', { state: { tab: 'signup' } })),
    onSecondary: () => (user ? signOut() : navigate('/auth', { state: { tab: 'signin' } })),
  };
}

const scrollToContent = () =>
  document.getElementById('home-content')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

// ---- small pieces ---------------------------------------------------------
const HEART_PATH =
  'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

function RisingHeart({
  p,
  start,
  dx,
  rise,
  size,
  color,
}: {
  p: MotionValue<number>;
  start: number;
  dx: number;
  rise: number;
  size: number;
  color: string;
}) {
  const end = start + 0.22;
  const opacity = useTransform(p, [start, start + 0.04, end - 0.06, end], [0, 1, 0.9, 0]);
  const y = useTransform(p, [start, end], ['0vh', `${-rise}vh`]);
  const x = useTransform(p, [start, end], ['0vw', `${dx}vw`]);
  const scale = useTransform(p, [start, end], [0.5, 1.15]);
  return (
    // outer span does the static centring; framer owns the transform on the svg
    <span
      aria-hidden
      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
      style={{
        left: px(HANDS.x, SRC_W),
        top: px(HANDS.y - 18, SRC_H),
        width: `clamp(10px, ${size}vw, 26px)`,
      }}
    >
      <motion.svg
        viewBox="0 0 24 24"
        className="block w-full drop-shadow-[0_2px_6px_rgba(255,243,232,0.8)]"
        style={{ opacity, x, y, scale }}
      >
        <path d={HEART_PATH} fill={color} />
      </motion.svg>
    </span>
  );
}

/**
 * Two different jobs, so the two screens never repeat each other:
 *  - "account": the intro screen's sign-up / sign-in (or dashboard / sign-out) pair.
 *  - "explore": the closing "Two paths. One story." screen, a single invitation to keep scrolling.
 */
function Buttons({ cta, mode = 'account' }: { cta: Cta; mode?: 'account' | 'explore' }) {
  if (mode === 'explore') {
    return (
      <div className="mt-6 flex justify-center sm:mt-8 [@media(max-height:560px)]:!mt-3">
        <button type="button" className={`${btnPrimary} group`} onClick={scrollToContent}>
          Explore Features
          <span className="ml-2 inline-block" aria-hidden>
            ↓
          </span>
        </button>
      </div>
    );
  }
  return (
    // side by side on every screen (stacked, the pair ran into the scroll cue on small and short phones)
    <div className="mt-6 flex flex-row flex-wrap items-center justify-center gap-3 sm:mt-8 [@media(max-height:560px)]:!mt-4">
      <button type="button" className={btnPrimary} onClick={cta.onStart}>
        {cta.startLabel}
      </button>
      <button type="button" className={btnGhost} onClick={cta.onSecondary}>
        {cta.secondaryLabel}
      </button>
    </div>
  );
}

/** Soft cream glow behind copy so it stays readable over clouds. */
const Scrim = () => (
  <div
    aria-hidden
    className="absolute -inset-x-8 -inset-y-12 -z-10 bg-[radial-gradient(closest-side,rgba(255,244,232,0.6),rgba(255,244,232,0))]"
  />
);

/**
 * Warms and softens the photo. Layer 1 lifts the shadows (grass, path) toward a pinkish
 * peach via screen blending, which barely touches the already-bright sky. Layer 2 is a
 * faint soft-light rose wash that nudges the whole sky pinker without dimming it.
 * Sits above every photo layer, so the resting frame gets the same treatment.
 */
const ShadowLift = () => (
  <>
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 mix-blend-screen"
      style={{
        background:
          'linear-gradient(to top, rgba(255,192,186,0.50) 0%, rgba(255,192,186,0.32) 40%, rgba(255,192,186,0.12) 100%)',
      }}
    />
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 mix-blend-soft-light"
      style={{ background: 'rgba(255,115,150,0.30)' }}
    />
  </>
);

/**
 * Soft hand-off into the next section: the bottom of the picture progressively blurs and
 * fades into the Features section's top colour (#F5A3B5), so there is no hard line where
 * the photo ends. `style` lets the animated hero fade it in only as the scene finishes.
 */
const SeamBlend = ({ style }: { style?: React.ComponentProps<typeof motion.div>['style'] }) => (
  <motion.div
    aria-hidden
    className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-[13%]"
    style={style}
  >
    {/* progressive blur: none at the top of the band, strongest at the very bottom */}
    <div
      className="absolute inset-0 backdrop-blur-[12px]"
      style={{
        maskImage: 'linear-gradient(to bottom, transparent 0%, #000 90%)',
        WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 90%)',
      }}
    />
    {/* colour melt into the next section */}
    <div
      className="absolute inset-0"
      style={{
        background:
          'linear-gradient(to bottom, rgba(245,163,181,0) 0%, rgba(245,163,181,0.5) 55%, #F5A3B5 100%)',
      }}
    />
  </motion.div>
);

// ---- the scene: photo layers locked to the 16:9 photo --------------------
// Always at least 12% wider than the screen and 9% taller than the stage, so the sideways
// shift that centres the couple, the slow push-in and the blur never expose an edge.
// On ultrawide screens the width is capped (so the couple doesn't balloon) and the scene's
// side edges fade into the stage gradient instead (see .hero-scene in index.css).
// (--stage-h is the stage's height, set by the .hero-vars class on the section: the full screen below the top bar, see index.css)
const sceneSize = {
  width: 'min(max(112vw, calc(var(--stage-h) * 1.938)), calc(var(--stage-h) * 2.18))',
  aspectRatio: '16 / 9',
} as const;

// ---- animated version -----------------------------------------------------
function AnimatedHero() {
  const cta = useCta();
  const track = useRef<HTMLElement>(null);
  const { scrollYProgress: rawProgress } = useScroll({ target: track, offset: ['start start', 'end end'] });
  const phone = useMediaQuery(PHONE_QUERY);
  // Spring-smoothed progress: wheel notches glide instead of jumping, which reads as slower and calmer.
  // (Over-damped on purpose so the walk never overshoots or bounces back.) Much lighter on a phone, see SPRING_PHONE.
  const p = useSpring(rawProgress, phone ? SPRING_PHONE : SPRING_DESKTOP);

  // intro copy (middle of the screen) fades up and away
  const introOpacity = useTransform(p, [T.titleOut[0], T.titleOut[1]], [1, 0]);
  const introY = useTransform(p, [T.titleOut[0], T.titleOut[1]], ['0px', '-48px']);
  const introBlur = useTransform(p, [T.titleOut[0], T.titleOut[1]], ['blur(0px)', 'blur(6px)']);
  const introVis = useTransform(p, (v) => (v > T.titleOut[1] ? 'hidden' : 'visible'));
  const cueOpacity = useTransform(p, [0, 0.06], [1, 0]);

  // the walk
  // Start far enough out to be off-screen at any aspect ratio: on a phone the photo is
  // cropped to its centre, so the couple's resting spots sit close to the screen edges.
  const boyX = useTransform(p, [T.walk[0], T.walk[1]], ['-85vw', '0vw'], { ease: walkEase });
  const girlX = useTransform(p, [T.walk[0], T.walk[1]], ['85vw', '0vw'], { ease: walkEase });
  const step = (phase: number) => (v: number) => {
    const w = clamp01((v - T.walk[0]) / (T.walk[1] - T.walk[0]));
    const envelope = w <= 0 || w >= 1 ? 0 : clamp01((1 - w) / 0.2);
    return -Math.abs(Math.sin(v * 95 + phase)) * 3 * envelope;
  };
  const boyBob = useTransform(p, step(0));
  const girlBob = useTransform(p, step(Math.PI / 2));

  // original photo takes over once they've landed; cutouts then idle hidden
  const originalOpacity = useTransform(p, [T.reveal[0], T.reveal[1]], [0, 1]);
  const cutoutVis = useTransform(p, (v) => (v >= T.reveal[1] ? 'hidden' : 'visible'));

  // slow push-in toward the clasped hands + sun warming up
  const dolly = useTransform(p, [0, 1], [1, 1.07]);
  // grade always on; blur ramps in with the closing line and scales with screen width
  const sceneFilter = useTransform(p, (v) => {
    const t = clamp01((v - T.blur[0]) / (T.blur[1] - T.blur[0]));
    if (t <= 0) return SCENE_GRADE;
    const maxBlur = Math.min(11, Math.max(3, window.innerWidth * 0.0065));
    return `${SCENE_GRADE} blur(${(t * maxBlur).toFixed(2)}px)`;
  });
  const sunOpacity = useTransform(p, [0, 0.7, 1], [0.35, 0.8, 1]);

  // the picture's bottom edge melts into the next section as the sequence finishes
  const seamOpacity = useTransform(p, [0.82, 1], [0, 1]);

  // closing copy (upper sky) arrives once they hold hands
  const closeOpacity = useTransform(p, [T.closeIn[0], T.closeIn[1]], [0, 1]);
  const closeY = useTransform(p, [T.closeIn[0], T.closeIn[1]], ['28px', '0px']);
  const closeVis = useTransform(p, (v) => (v < T.closeIn[0] + 0.01 ? 'hidden' : 'visible'));

  return (
    <section
      ref={track}
      aria-label="Welcome to CoupleConnect"
      // The track is how far you scroll through the hero: 520vh on a desktop (slow and cinematic), well under half that on a
      // phone, where the whole walk is about one swipe of the thumb. The pink behind the sticky stage is the colour of the
      // picture's bottom edge: if the stage ever falls a few pixels short of the screen (browser bar sliding away), the gap is
      // pink like the picture, never the white page colour.
      // (the top bar floats over the picture, so the stage is the whole screen; --nav-over is what the bar covers)
      className="hero-vars relative h-[220svh] bg-[#DB8AA1] md:h-[520vh] [--nav-h:0rem] [--nav-over:3.5rem] sm:[--nav-over:4rem]"
    >
      <div className="sticky top-[var(--nav-h)] h-[var(--stage-h)] overflow-hidden bg-[linear-gradient(180deg,#F9C8AE_0%,#F6A5A2_55%,#D9788A_100%)]">
        {/* Scene */}
        <motion.div
          className="hero-scene absolute bottom-0 left-1/2 will-change-transform"
          style={{
            ...sceneSize,
            x: `-${HANDS_X_PCT}%`,
            y: SCENE_DROP,
            scale: dolly,
            filter: sceneFilter,
            transformOrigin: `${px(HANDS.x, SRC_W)} ${px(HANDS.y, SRC_H)}`,
          }}
        >
          <img
            src={platePhoto}
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full select-none"
            draggable={false}
            decoding="async"
            {...highPriority}
          />

          <motion.img
            src={boyCutout}
            alt=""
            aria-hidden
            draggable={false}
            className="absolute select-none will-change-transform"
            style={{
              left: px(BOY.x, SRC_W),
              top: px(BOY.y, SRC_H),
              width: px(BOY.w, SRC_W),
              x: boyX,
              y: boyBob,
              visibility: cutoutVis,
            }}
          />
          <motion.img
            src={girlCutout}
            alt=""
            aria-hidden
            draggable={false}
            className="absolute select-none will-change-transform"
            style={{
              left: px(GIRL.x, SRC_W),
              top: px(GIRL.y, SRC_H),
              width: px(GIRL.w, SRC_W),
              x: girlX,
              y: girlBob,
              visibility: cutoutVis,
            }}
          />

          <motion.img
            src={originalPhoto}
            alt="A couple walking hand in hand toward a glowing sunset"
            draggable={false}
            className="absolute inset-0 h-full w-full select-none"
            style={{ opacity: originalOpacity }}
          />

          <ShadowLift />

          {/* sun glow */}
          <motion.div
            aria-hidden
            className="pointer-events-none absolute mix-blend-screen"
            style={{
              left: px(SUN.x, SRC_W),
              top: px(SUN.y, SRC_H),
              width: '16%',
              aspectRatio: '1 / 1',
              x: '-50%',
              y: '-50%',
              opacity: sunOpacity,
              background:
                'radial-gradient(circle, rgba(255,250,214,0.9) 0%, rgba(255,232,160,0.35) 38%, rgba(255,232,160,0) 70%)',
            }}
          />

          {/* hearts rise when their hands meet */}
          <RisingHeart p={p} start={0.7} dx={-2.2} rise={14} size={1.5} color="#D6456B" />
          <RisingHeart p={p} start={0.73} dx={1.8} rise={19} size={1.1} color="#F5B63C" />
          <RisingHeart p={p} start={0.76} dx={3.4} rise={12} size={1.3} color="#FF8A76" />
          <RisingHeart p={p} start={0.78} dx={-4} rise={17} size={0.9} color="#FFF3E8" />
          <RisingHeart p={p} start={0.8} dx={0.6} rise={22} size={1.6} color="#D6456B" />
        </motion.div>

        {/* bottom edge of the picture blurs and melts into the next section */}
        <SeamBlend style={{ opacity: seamOpacity }} />

        {/* Intro: title + captions, in the middle */}
        <motion.div
          className="absolute inset-0 z-10 flex items-center justify-center px-5 pb-[var(--hero-extra)] pt-[var(--nav-over)] text-center"
          style={{
            opacity: introOpacity,
            y: introY,
            // (no blur on a phone: it makes the thumb-scroll stutter and the fade alone reads just as well)
            filter: phone ? undefined : introBlur,
            visibility: introVis,
          }}
        >
          <div className="relative max-w-3xl">
            <Scrim />
            <h1 className="font-serif text-[clamp(2.6rem,8.5vw,5.75rem)] font-bold leading-[1.02] tracking-tight text-[#4A2330] [@media(max-height:560px)]:!text-[2.1rem]">
              <span className="inline-block">Couple</span>{' '}
              <span className="inline-block text-[#A02B4B]">Connect</span>
            </h1>
            <p
              className={`mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-[#66283A] sm:mt-5 sm:text-xl [@media(max-height:560px)]:!mt-2 [@media(max-height:560px)]:!text-[0.9rem] ${captionShadow}`}
            >
              Connect deeper with your partner through shared memories and moments. Create, share,
              and cherish your love story together in one beautiful space.
            </p>
            <Buttons cta={cta} mode="account" />
          </div>
        </motion.div>

        {/* Outro: appears once they hold hands, in the sky above them */}
        <motion.div
          className="absolute inset-x-0 top-[calc(var(--nav-over)+5%)] z-10 flex justify-center px-5 text-center sm:top-[calc(var(--nav-over)+7%)]"
          style={{ opacity: closeOpacity, y: closeY, visibility: closeVis }}
        >
          <div className="relative max-w-2xl">
            <Scrim />
            <p className="mb-2 hidden text-xs font-semibold uppercase tracking-[0.22em] text-[#66283A] sm:block">
              Made for two
            </p>
            <h2 className="font-serif text-[clamp(1.9rem,5vw,3.6rem)] font-bold leading-[1.05] tracking-tight text-[#4A2330]">
              Two paths. <span className="text-[#A02B4B]">One story.</span>
            </h2>
            <p className={`mx-auto mt-3 max-w-lg text-base text-[#66283A] sm:text-lg ${captionShadow}`}>
              Meet in the middle, and keep every moment you share.
            </p>
            <div className="[&>div]:mt-5">
              <Buttons cta={cta} mode="explore" />
            </div>
          </div>
        </motion.div>

        {/* scroll cue */}
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-[calc(1rem+var(--hero-extra))] z-10 flex flex-col items-center gap-1 text-xs font-semibold tracking-[0.2em] text-[#66283A] [text-shadow:0_1px_10px_rgba(255,240,236,0.9)] [@media(max-height:560px)]:hidden"
          style={{ opacity: cueOpacity }}
        >
          SCROLL
          <span className="block h-7 w-px animate-pulse bg-[#66283A]/70" />
        </motion.div>
      </div>
    </section>
  );
}

// ---- reduced-motion version: the finished photo, copy up in the sky -------
function StaticHero() {
  const cta = useCta();
  return (
    <section
      aria-label="Welcome to CoupleConnect"
      className="hero-vars relative [--nav-h:0rem] [--nav-over:3.5rem] sm:[--nav-over:4rem]"
    >
      <div className="relative h-[var(--stage-h)] min-h-[520px] overflow-hidden bg-[linear-gradient(180deg,#F9C8AE_0%,#F6A5A2_55%,#D9788A_100%)]">
        <div
          className="hero-scene absolute bottom-0 left-1/2"
          style={{ ...sceneSize, transform: `translate(-${HANDS_X_PCT}%, ${SCENE_DROP})`, filter: SCENE_GRADE }}
        >
          <img
            src={originalPhoto}
            alt="A couple walking hand in hand toward a glowing sunset"
            className="h-full w-full"
            decoding="async"
            {...highPriority}
          />
          <ShadowLift />
        </div>
        <SeamBlend />

        <div className="absolute inset-x-0 top-[calc(var(--nav-over)+4%)] z-10 flex justify-center px-5 text-center sm:top-[calc(var(--nav-over)+6%)]">
          <div className="relative max-w-2xl">
            <Scrim />
            <h1 className="font-serif text-[clamp(2rem,6vw,4.2rem)] font-bold leading-[1.02] tracking-tight text-[#4A2330]">
              Couple <span className="text-[#A02B4B]">Connect</span>
            </h1>
            <p
              className={`mx-auto mt-3 line-clamp-3 max-w-xl text-base leading-relaxed text-[#66283A] sm:text-lg ${captionShadow}`}
            >
              Connect deeper with your partner through shared memories and moments. Create, share,
              and cherish your love story together in one beautiful space.
            </p>
            <div className="[&>div]:mt-5 [&>div]:flex-row">
              <Buttons cta={cta} mode="account" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const ScrollCoupleHero = () => {
  const reduce = useReducedMotion();
  return reduce ? <StaticHero /> : <AnimatedHero />;
};

export default ScrollCoupleHero;

