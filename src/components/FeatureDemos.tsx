import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ComponentType, CSSProperties, FormEvent, ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { Monitor, Search, Send, Smartphone, Star, Tablet } from "lucide-react";
import { PHASE_COLOR, PHASE_TINT } from "@/components/home/cycle/CycleDial";
import { buildPhases, phaseForDay } from "@/lib/cyclePhases";
import { PARTNER_CARE, SYMPTOM_HELP } from "@/lib/cycleRole";
import "./Burst.css";

/**
 * The "Try it" side of each feature card on the home page: a tiny, safe, fake-data demo that really responds
 * to taps and typing (nothing is saved or sent anywhere), plus three short "how it works" steps.
 * Demos are drawn to fit a ~288 x 114 px panel.
 */

export const DEFAULT_ME = "Alex";
export const DEFAULT_PARTNER = "Emma";

/** The two names a visitor can type above the feature cards. Kept only in their own browser. */
export const NAMES_KEY = "cc_home_names";
export const NAME_MAX = 14;
export type Names = { me: string; partner: string };
export const readNames = (): Names => {
  try {
    const v = JSON.parse(localStorage.getItem(NAMES_KEY) ?? "null");
    return { me: String(v?.me ?? "").slice(0, NAME_MAX), partner: String(v?.partner ?? "").slice(0, NAME_MAX) };
  } catch {
    return { me: "", partner: "" };
  }
};

export type DemoProps = { me: string; partner: string };
export type FeatureBack = { Demo: ComponentType<DemoProps>; steps: [string, string, string] };

/* ── little bursts of emoji that make taps feel rewarding ─────────────────── */
export const HEARTS = ["💖", "💕", "💗", "✨"];
export const CONFETTI = ["💖", "✨", "🎉", "💕", "⭐", "🌸"];

export function Burst({
  x,
  y,
  set,
  count = 10,
  spread = 64,
  size = 1,
  onDone,
}: {
  x: number; // % across the nearest positioned parent
  y: number; // % down it
  set: string[];
  count?: number;
  spread?: number;
  size?: number;
  onDone?: () => void;
}) {
  const items = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.7;
        const d = spread * (0.55 + Math.random() * 0.6);
        return {
          dx: Math.cos(a) * d,
          dy: Math.sin(a) * d - spread * 0.25,
          e: set[i % set.length],
          s: (0.8 + Math.random() * 0.7) * size,
          rot: (Math.random() - 0.5) * 90,
          delay: Math.random() * 0.1,
        };
      }),
    [count, set, spread, size],
  );
  useEffect(() => {
    const t = window.setTimeout(() => onDone?.(), 1400);
    return () => window.clearTimeout(t);
  }, [onDone]);
  return (
    <span aria-hidden className="pointer-events-none absolute z-20" style={{ left: `${x}%`, top: `${y}%` }}>
      {items.map((p, i) => (
        <i
          key={i}
          className="feature-burst-p"
          style={{ "--dx": `${p.dx}px`, "--dy": `${p.dy}px`, "--s": p.s, "--rot": `${p.rot}deg`, animationDelay: `${p.delay}s` } as CSSProperties}
        >
          {p.e}
        </i>
      ))}
    </span>
  );
}

type Fire = (from: Element | null, set?: string[], count?: number) => void;
const BurstCtx = createContext<Fire>(() => {});
/** Demos call this to pop a burst of emoji out of whatever the visitor just tapped. */
export const useBurst = () => useContext(BurstCtx);

/** The framed area a demo lives in; it hosts the emoji bursts. */
export function DemoStage({ children }: { children: ReactNode }) {
  const reduce = !!useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const seq = useRef(0);
  const [b, setB] = useState<{ id: number; x: number; y: number; set: string[]; count: number } | null>(null);
  const done = useCallback(() => setB(null), []);
  const fire = useCallback<Fire>(
    (from, set = HEARTS, count = 10) => {
      const root = ref.current;
      if (reduce || !root || !from) return;
      const r = root.getBoundingClientRect();
      const f = from.getBoundingClientRect();
      if (!r.width || !r.height) return;
      // percentages, so the position is right even though the page is shrunk with CSS zoom
      setB({ id: ++seq.current, x: ((f.left + f.width / 2 - r.left) / r.width) * 100, y: ((f.top + f.height / 2 - r.top) / r.height) * 100, set, count });
    },
    [reduce],
  );
  return (
    <BurstCtx.Provider value={fire}>
      <div ref={ref} className="relative min-h-0 flex-1 overflow-hidden rounded-xl bg-white/70 p-2.5 ring-1 ring-[#E8B5BF]/50">
        {children}
        {b && <Burst key={`burst-${b.id}`} x={b.x} y={b.y} set={b.set} count={b.count} onDone={done} />}
      </div>
    </BurstCtx.Provider>
  );
}

const inputCls =
  "h-8 w-full min-w-0 rounded-lg border border-[#E8B5BF] bg-white px-2.5 text-xs text-[#4A2330] outline-none placeholder:text-[#B58C97] focus:border-[#B73158] focus:ring-2 focus:ring-[#B73158]/20";
const primaryCls =
  "h-8 shrink-0 rounded-lg bg-[#B73158] px-3 text-xs font-semibold text-white transition hover:bg-[#C93E66] active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B73158] disabled:opacity-50";
const chipCls = (on: boolean) =>
  `rounded-full border px-2.5 py-1 text-[11px] leading-none transition active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#B73158] ${
    on ? "border-[#B73158] bg-[#FFE1E6] text-[#8E2441]" : "border-[#E8B5BF] bg-white text-[#66283A] hover:border-[#B73158]"
  }`;
const linkCls = "text-[11px] font-medium text-[#B73158] underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B73158]";
const softCard = "rounded-xl bg-gradient-to-br from-[#FFE1E6] to-[#FFD9C2]";

/* 1 ─ Create Beautiful Memories ───────────────────────────────────────── */
const PHOTOS = ["🌅", "🎬", "🍕"];
function MemoryDemo() {
  const burst = useBurst();
  const [title, setTitle] = useState("Our first date");
  const [photo, setPhoto] = useState(0);
  const [saved, setSaved] = useState(false);

  if (saved) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2">
        <div className={`feature-rise flex w-full items-center gap-3 p-2.5 shadow-sm ${softCard}`}>
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-white text-2xl">{PHOTOS[photo]}</span>
          <span className="min-w-0 flex-1 text-left">
            <span className="block truncate font-serif text-sm font-semibold">{title.trim() || "Untitled memory"}</span>
            <span className="text-[11px] text-[#8A4A5C]">Saved to your memories 💕</span>
          </span>
        </div>
        <button type="button" className={linkCls} onClick={() => setSaved(false)}>Add another</button>
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col justify-between">
      <input aria-label="Memory title" className={inputCls} value={title} maxLength={32} placeholder="Name this memory" onChange={(e) => setTitle(e.target.value)} />
      <div className="flex items-center gap-1.5">
        <span className="mr-1 text-[11px] text-[#8A4A5C]">Photo</span>
        {PHOTOS.map((p, i) => (
          <button key={p} type="button" aria-label={`Photo ${i + 1}`} aria-pressed={i === photo} onClick={() => setPhoto(i)} className={`grid h-8 w-9 place-items-center rounded-lg border text-base transition ${i === photo ? "border-[#B73158] bg-[#FFE1E6]" : "border-[#E8B5BF] bg-white hover:border-[#B73158]"}`}>
            {p}
          </button>
        ))}
      </div>
      <button type="button" className={`${primaryCls} w-full`} onClick={(e) => { burst(e.currentTarget, HEARTS, 14); setSaved(true); }}>Save memory</button>
    </div>
  );
}

/* 2 ─ Timeline View ─────────────────────────────────────────────────────── */
const MILESTONES = [
  { m: "Jan", t: "First hello", e: "👋" },
  { m: "Mar", t: "First date", e: "🍕" },
  { m: "Jun", t: "First trip together", e: "✈️" },
  { m: "Sep", t: "Met the family", e: "🏡" },
  { m: "Dec", t: "First holiday", e: "🎄" },
];
function TimelineDemo() {
  const [i, setI] = useState(1);
  const m = MILESTONES[i];
  return (
    <div className="flex h-full flex-col justify-between">
      <div key={i} className={`feature-rise flex items-center gap-2.5 p-2 ${softCard}`}>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-xl">{m.e}</span>
        <span className="min-w-0 text-left">
          <span className="block truncate font-serif text-sm font-semibold leading-tight">{m.t}</span>
          <span className="text-[11px] text-[#8A4A5C]">{m.m} · milestone {i + 1} of {MILESTONES.length}</span>
        </span>
      </div>
      <div>
        <input type="range" min={0} max={MILESTONES.length - 1} step={1} value={i} onChange={(e) => setI(Number(e.target.value))} aria-label="Scrub through your timeline" className="block w-full accent-[#B73158]" />
        <div className="flex justify-between px-1 text-[10px] text-[#8A4A5C]" aria-hidden>
          {MILESTONES.map((x, k) => (
            <span key={x.m} className={k === i ? "font-semibold text-[#B73158]" : ""}>{x.m}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* 3 ─ Mark Favorites ────────────────────────────────────────────────────── */
const FAV_ITEMS = [
  { e: "🌅", t: "Sunset at the pier" },
  { e: "🎂", t: "The birthday surprise" },
  { e: "🍜", t: "Rainy-day ramen" },
];
function FavoritesDemo() {
  const burst = useBurst();
  const [fav, setFav] = useState([true, false, false]);
  const [only, setOnly] = useState(false);
  const count = fav.filter(Boolean).length;
  return (
    <div className="flex h-full flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-[#66283A]">⭐ {count} favorite{count === 1 ? "" : "s"}</span>
        <button type="button" aria-pressed={only} onClick={() => setOnly((o) => !o)} className={chipCls(only)}>Only favorites</button>
      </div>
      <ul className="flex flex-1 flex-col justify-center gap-1">
        {FAV_ITEMS.map((it, i) =>
          only && !fav[i] ? null : (
            <li key={it.t} className="flex items-center gap-2 rounded-lg bg-white px-2 py-1 shadow-sm">
              <span className="text-base">{it.e}</span>
              <span className="min-w-0 flex-1 truncate text-left text-xs">{it.t}</span>
              <button
                type="button"
                aria-pressed={fav[i]}
                aria-label={`${fav[i] ? "Remove from" : "Add to"} favorites: ${it.t}`}
                onClick={(e) => {
                  if (!fav[i]) burst(e.currentTarget, ["⭐", "✨", "💛"], 9);
                  setFav((f) => f.map((v, k) => (k === i ? !v : v)));
                }}
                className="grid h-6 w-6 place-items-center rounded-full transition hover:bg-[#FFE1E6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B73158]"
              >
                <Star key={fav[i] ? "on" : "off"} className={`h-4 w-4 ${fav[i] ? "feature-starpop fill-[#FFB93C] text-[#E8A21A]" : "text-[#C9A0AB]"}`} />
              </button>
            </li>
          ),
        )}
        {only && count === 0 && <li className="text-center text-[11px] text-[#8A4A5C]">Star a memory to see it here</li>}
      </ul>
    </div>
  );
}

/* 4 ─ Search & Filter ───────────────────────────────────────────────────── */
const SEARCH_ITEMS = [
  { t: "First date at the café", tags: "date café coffee", e: "☕" },
  { t: "Sunset walk on the beach", tags: "beach sunset walk", e: "🌅" },
  { t: "Anniversary dinner", tags: "anniversary date dinner", e: "🥂" },
  { t: "Road trip to the mountains", tags: "trip mountains road", e: "🏔️" },
  { t: "Movie night under blankets", tags: "movie cozy night", e: "🎬" },
];
function SearchDemo() {
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const hits = SEARCH_ITEMS.filter((s) => !term || s.t.toLowerCase().includes(term) || s.tags.includes(term));
  return (
    <div className="flex h-full flex-col gap-1.5">
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#B58C97]" />
        <input aria-label="Search memories" className={`${inputCls} pl-7`} value={q} maxLength={24} placeholder="Try “beach” or “date”" onChange={(e) => setQ(e.target.value)} />
      </div>
      <ul className="flex flex-1 flex-col justify-start gap-1">
        {hits.slice(0, 3).map((s) => (
          <li key={s.t} className="feature-rise flex items-center gap-2 rounded-lg bg-white px-2 py-1 shadow-sm">
            <span className="text-sm">{s.e}</span>
            <span className="min-w-0 flex-1 truncate text-left text-xs">{s.t}</span>
          </li>
        ))}
        {hits.length === 0 && <li className="pt-2 text-center text-[11px] text-[#8A4A5C]">No match for “{q.trim()}” — try “date”</li>}
      </ul>
    </div>
  );
}

/* 5 ─ Private & Secure ──────────────────────────────────────────────────── */
function PrivacyDemo({ me, partner }: DemoProps) {
  const [stranger, setStranger] = useState(false);
  return (
    <div className="flex h-full flex-col justify-between gap-2">
      <div className="relative overflow-hidden rounded-xl">
        <div className={`flex items-center gap-2.5 p-2 transition duration-300 ${softCard} ${stranger ? "blur-[5px]" : ""}`} aria-hidden={stranger}>
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-xl">💍</span>
          <span className="min-w-0 text-left">
            <span className="block truncate font-serif text-sm font-semibold leading-tight">Our engagement night</span>
            <span className="text-[11px] text-[#8A4A5C]">{me} & {partner}</span>
          </span>
        </div>
        {stranger && (
          <div key="lock" className="feature-shake absolute inset-0 grid place-items-center bg-[#4A2330]/55 text-center text-white">
            <span className="text-xs font-medium">🔒 Private — only {me} & {partner} can open this</span>
          </div>
        )}
      </div>
      <p className="text-center text-[11px] text-[#8A4A5C]">{stranger ? "This is all a stranger would ever see." : "Here's your memory, just as you two see it."}</p>
      <button type="button" className={`${primaryCls} w-full`} onClick={() => setStranger((s) => !s)}>
        {stranger ? "Back to my view" : "Peek as a stranger"}
      </button>
    </div>
  );
}

/* 6 ─ Mobile Optimized ──────────────────────────────────────────────────── */
const DEVICES = [
  { id: "phone", label: "Phone", Icon: Smartphone, w: "34%", cols: 1 },
  { id: "tablet", label: "Tablet", Icon: Tablet, w: "66%", cols: 2 },
  { id: "desktop", label: "Desktop", Icon: Monitor, w: "100%", cols: 3 },
] as const;
function MobileDemo() {
  const [d, setD] = useState<(typeof DEVICES)[number]["id"]>("phone");
  const cur = DEVICES.find((x) => x.id === d)!;
  return (
    <div className="flex h-full flex-col justify-between gap-2">
      <div className="flex justify-center gap-1.5" role="group" aria-label="Preview on a device">
        {DEVICES.map(({ id, label, Icon }) => (
          <button key={id} type="button" aria-pressed={id === d} onClick={() => setD(id)} className={`${chipCls(id === d)} inline-flex items-center gap-1`}>
            <Icon className="h-3 w-3 max-[389px]:hidden" aria-hidden /> {label}
          </button>
        ))}
      </div>
      <div className="flex flex-1 items-end justify-center">
        <div className="h-[58px] overflow-hidden rounded-lg border-2 border-[#4A2330]/70 bg-[#FFF1EC] transition-[width] duration-500 ease-out" style={{ width: cur.w }}>
          <div className="h-2 bg-[#B73158]" />
          <div className="grid gap-1 p-1" style={{ gridTemplateColumns: `repeat(${cur.cols}, minmax(0, 1fr))` }}>
            {[0, 1, 2, 3, 4, 5].map((k) => (
              <div key={k} className="h-3.5 rounded bg-gradient-to-br from-[#F58FA5] to-[#FFB08A]" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* 7 ─ Couple Chat ───────────────────────────────────────────────────────── */
const REPLIES = ["Love you more 💖", "Can't wait to see you 😘", "You just made my day 🥰"];
type Msg = { from: "me" | "them"; text: string };
function ChatDemo({ partner }: DemoProps) {
  const burst = useBurst();
  const [msgs, setMsgs] = useState<Msg[]>([{ from: "them", text: "Miss you already 💕" }]);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const replies = useRef(0);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const send = (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    burst(e.currentTarget.querySelector('button[type="submit"]'), ["💕", "💖"], 6);
    setMsgs((m) => [...m.slice(-2), { from: "me", text: t }]);
    setText("");
    setTyping(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const reply = REPLIES[replies.current++ % REPLIES.length]; // picked here, not inside the state update (React may run that twice)
      setTyping(false);
      setMsgs((m) => [...m.slice(-2), { from: "them", text: reply }]);
    }, 1300);
  };

  return (
    <div className="flex h-full flex-col gap-1.5">
      <div className="flex flex-1 flex-col justify-end gap-1 overflow-hidden" aria-live="polite">
        {msgs.map((m, i) => (
          <div key={`${i}-${m.text}`} className={`feature-rise max-w-[80%] rounded-2xl px-2.5 py-1 text-left text-xs ${m.from === "me" ? "self-end rounded-br-sm bg-[#B73158] text-white" : "self-start rounded-bl-sm bg-white text-[#4A2330] shadow-sm"}`}>
            {m.text}
          </div>
        ))}
        {typing && (
          <div className="self-start rounded-2xl rounded-bl-sm bg-white px-2.5 py-1 text-xs text-[#8A4A5C] shadow-sm" aria-label={`${partner} is typing`}>
            <span className="inline-flex gap-0.5">
              <i className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#C9A0AB] [animation-delay:-0.2s]" />
              <i className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#C9A0AB] [animation-delay:-0.1s]" />
              <i className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#C9A0AB]" />
            </span>
          </div>
        )}
      </div>
      <form onSubmit={send} className="flex gap-1.5">
        <input aria-label={`Message ${partner}`} className={inputCls} value={text} maxLength={60} placeholder={`Message ${partner}…`} onChange={(e) => setText(e.target.value)} />
        <button type="submit" aria-label="Send message" className={`${primaryCls} grid w-9 place-items-center px-0`} disabled={!text.trim()}>
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}

/* 8 ─ Custom Quizzes ────────────────────────────────────────────────────── */
const QUIZ = [
  { q: "Our perfect evening?", options: ["Sunset walk 🌅", "Movie night 🎬", "Cook together 🍳"], partner: 0 },
  { q: "Dream trip together?", options: ["Beach 🏖️", "Mountains 🏔️", "City break 🌆"], partner: 2 },
];
function QuizDemo({ partner }: DemoProps) {
  const burst = useBurst();
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [matches, setMatches] = useState(0);

  if (step >= QUIZ.length) {
    return (
      <div className="feature-rise flex h-full flex-col items-center justify-center gap-1.5 text-center">
        <span className="text-2xl">{matches === QUIZ.length ? "💞" : "💗"}</span>
        <span className="font-serif text-sm font-semibold">You matched {matches} of {QUIZ.length} with {partner}</span>
        <button type="button" className={linkCls} onClick={() => { setStep(0); setPicked(null); setMatches(0); }}>Play again</button>
      </div>
    );
  }
  const item = QUIZ[step];
  const same = picked !== null && picked === item.partner;
  return (
    <div className="flex h-full flex-col justify-between gap-1.5">
      <p className="text-left text-xs font-semibold">
        <span className="mr-1.5 text-[#B73158]">{step + 1}/{QUIZ.length}</span>{item.q}
      </p>
      <div className="grid grid-cols-3 gap-1.5">
        {item.options.map((o, i) => (
          <button
            key={o}
            type="button"
            disabled={picked !== null}
            onClick={(e) => {
              setPicked(i);
              if (i === item.partner) {
                burst(e.currentTarget, ["💘", "💖", "✨"], 12);
                setMatches((m) => m + 1);
              }
            }}
            className={`min-h-[38px] rounded-lg border px-1 py-1 text-[11px] leading-tight transition ${picked === i ? "border-[#B73158] bg-[#FFE1E6]" : "border-[#E8B5BF] bg-white enabled:hover:border-[#B73158]"} ${picked !== null && i === item.partner ? "ring-2 ring-[#FFB93C]" : ""}`}
          >
            {o}
          </button>
        ))}
      </div>
      <div className="flex h-8 items-center justify-between gap-2">
        {picked === null ? (
          <span className="text-[11px] text-[#8A4A5C]">Pick one — then see what {partner} chose</span>
        ) : (
          <>
            <span className="feature-rise text-left text-[11px] leading-tight text-[#66283A]">
              {partner} chose {item.options[item.partner].split(" ")[0]}… {same ? "a match! 💘" : "different, but now you know 😄"}
            </span>
            <button
              type="button"
              className={`${primaryCls} !h-7`}
              onClick={(e) => {
                if (step + 1 >= QUIZ.length && matches > 0) burst(e.currentTarget, ["💞", "🎉", "✨"], 16);
                setStep((s) => s + 1);
                setPicked(null);
              }}
            >
              {step + 1 < QUIZ.length ? "Next" : "Score"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* 9 ─ Mood Tracker ──────────────────────────────────────────────────────── */
const MOODS = [
  { e: "😊", l: "happy" },
  { e: "🥰", l: "loved" },
  { e: "😴", l: "sleepy" },
  { e: "🤩", l: "excited" },
  { e: "🥺", l: "missing you" },
];
function MoodDemo({ me, partner }: DemoProps) {
  const burst = useBurst();
  const [mood, setMood] = useState<number | null>(null);
  return (
    <div className="flex h-full flex-col justify-between gap-1.5">
      <p className="text-left text-xs font-semibold">How are you feeling, {me}?</p>
      <div className="flex items-center justify-between gap-1">
        {MOODS.map((m, i) => (
          <button key={m.l} type="button" aria-label={m.l} aria-pressed={mood === i} onClick={(e) => { burst(e.currentTarget, [m.e, "✨"], 8); setMood(i); }} className={`grid h-9 w-9 place-items-center rounded-full border text-lg transition ${mood === i ? "scale-110 border-[#B73158] bg-[#FFE1E6]" : "border-[#E8B5BF] bg-white hover:scale-105 hover:border-[#B73158]"}`}>
            {m.e}
          </button>
        ))}
      </div>
      <p className="flex h-8 items-center justify-center text-[11px] leading-tight text-[#66283A]">
        {mood !== null ? <span className="feature-rise block">Shared with {partner} ✓</span> : <>{partner} is feeling 🥰</>}
      </p>
    </div>
  );
}

/* 10 ─ Love Notes ───────────────────────────────────────────────────────── */
const NOTE_IDEAS = ["Thinking of you 💭", "Proud of you 🌟", "Dinner's on me 🍝"];
function NotesDemo({ partner }: DemoProps) {
  const burst = useBurst();
  const [text, setText] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [n, setN] = useState(0);
  const send = (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    burst(e.currentTarget.querySelector('button[type="submit"]'), ["💌", "💖", "✨"], 10);
    setSent(t);
    setN((x) => x + 1);
    setText("");
  };
  return (
    <div className="flex h-full flex-col justify-between gap-1.5">
      <div className="flex flex-wrap gap-1">
        {NOTE_IDEAS.map((idea) => (
          <button key={idea} type="button" className={chipCls(false)} onClick={() => setText(idea)}>{idea}</button>
        ))}
      </div>
      <form onSubmit={send} className="flex gap-1.5">
        <input aria-label={`Love note for ${partner}`} className={inputCls} value={text} maxLength={48} placeholder={`A sweet note for ${partner}…`} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className={primaryCls} disabled={!text.trim()}>Send</button>
      </form>
      <div className="flex h-9 items-center">
        {sent ? (
          <div key={n} className={`feature-rise flex w-full items-center gap-2 px-2 py-1 ${softCard}`}>
            <span className="text-lg">💌</span>
            <span className="min-w-0 text-left text-[11px] leading-tight text-[#66283A]">
              <span className="block truncate font-semibold">“{sent}”</span>
              Delivered to {partner}
            </span>
          </div>
        ) : (
          <span className="w-full text-center text-[11px] text-[#8A4A5C]">Write or pick a note and send it</span>
        )}
      </div>
    </div>
  );
}

/* 11 ─ Cycle Tracker ────────────────────────────────────────────────────── */
// the same phase maths, colours and partner tips as the real tracker, on a made-up 28-day cycle
const CYCLE = buildPhases(28, 5);
const FEELINGS = ["Cramps", "Headache", "Fatigue"];
const thumbCls =
  "[&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-[#B73158] [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow [&::-moz-range-thumb]:h-2.5 [&::-moz-range-thumb]:w-2.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-[#B73158] [&::-moz-range-thumb]:bg-white";
function CycleDemo({ me, partner }: DemoProps) {
  const burst = useBurst();
  const [day, setDay] = useState(2);
  const [follows, setFollows] = useState(false);
  const [felt, setFelt] = useState<string | null>("Cramps");
  const phase = phaseForDay(day, CYCLE);
  const care = PARTNER_CARE[phase.key];
  const left = 29 - day;

  return (
    <div className="flex h-full flex-col justify-between gap-1">
      <div role="group" aria-label="Who is looking" className="grid grid-cols-2 gap-1 rounded-full bg-[#FFE1E6] p-0.5">
        {[false, true].map((theirs) => (
          <button
            key={String(theirs)}
            type="button"
            aria-pressed={follows === theirs}
            onClick={() => setFollows(theirs)}
            className={`truncate rounded-full px-2 py-1 text-[11px] font-semibold transition ${follows === theirs ? "bg-[#B73158] text-white" : "text-[#8E2441] hover:bg-white"}`}
          >
            {theirs ? `${me} sees` : `${partner} logs`}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="rounded-full px-2 py-0.5 font-semibold text-[#4A2330]" style={{ background: PHASE_TINT[phase.key] }}>Day {day} · {phase.label}</span>
        <span className="shrink-0 text-[#8A4A5C]">{left === 1 ? "Period expected tomorrow" : `Next period in ${left} days`}</span>
      </div>

      {/* the month in its four colours: drag along it */}
      <div className="relative h-4">
        <div aria-hidden className="absolute inset-x-0 top-1 flex h-2 overflow-hidden rounded-full">
          {CYCLE.map((s) => <span key={s.key} style={{ flexGrow: s.end - s.start + 1, background: PHASE_COLOR[s.key] }} />)}
        </div>
        <input
          type="range" min={1} max={28} value={day} aria-label="Day of the cycle"
          onChange={(e) => setDay(Number(e.target.value))}
          className={`absolute inset-0 h-4 w-full cursor-pointer appearance-none bg-transparent ${thumbCls}`}
        />
      </div>

      {follows ? (
        <div className={`feature-rise min-h-[46px] px-2.5 py-1.5 text-left ${softCard}`} aria-live="polite">
          <span className="block text-[11px] font-semibold text-[#8E2441]">{care.headline}</span>
          <span className="block text-[11px] leading-snug text-[#4A2330]">{felt ? `${felt}: ${SYMPTOM_HELP[felt]}` : care.tips[0]}</span>
        </div>
      ) : (
        <div className="min-h-[46px] text-left">
          <span className="block text-[11px] font-semibold">How does {partner} feel today?</span>
          <div className="mt-1 grid grid-cols-3 gap-1">
            {FEELINGS.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={felt === f}
                className={`${chipCls(felt === f)} !px-0.5`}
                onClick={(e) => { if (felt !== f) burst(e.currentTarget, HEARTS, 8); setFelt(felt === f ? null : f); }}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export const FEATURE_BACKS: Record<string, FeatureBack> = {
  "Create Beautiful Memories": {
    Demo: MemoryDemo,
    steps: ["Add a title, photos and the date", "Write what made it special", "Save it for both of you"],
  },
  "Timeline View": {
    Demo: TimelineDemo,
    steps: ["Every memory is placed by date", "Scroll back through your story", "Jump to any moment you like"],
  },
  "Mark Favorites": {
    Demo: FavoritesDemo,
    steps: ["Tap the star on a memory", "Star the ones you treasure most", "Filter to see only your favorites"],
  },
  "Search & Filter": {
    Demo: SearchDemo,
    steps: ["Type a word, place or feeling", "Results narrow as you type", "Find any moment in seconds"],
  },
  "Private & Secure": {
    Demo: PrivacyDemo,
    steps: ["Your memories stay between you two", "Kept private and encrypted", "Other users can't open them"],
  },
  "Mobile Optimized": {
    Demo: MobileDemo,
    steps: ["Open it on any device", "The layout adapts to your screen", "Capture memories on the go"],
  },
  "Couple Chat": {
    Demo: ChatDemo,
    steps: ["Open the chat with your partner", "Messages, photos and voice notes", "Replies arrive in real time"],
  },
  "Custom Quizzes": {
    Demo: QuizDemo,
    steps: ["Create a quiz or take one", "Answer, then your partner answers", "Compare and see your match"],
  },
  "Mood Tracker": {
    Demo: MoodDemo,
    steps: ["Pick how you're feeling today", "Your partner sees it right away", "Send a little care back"],
  },
  "Cycle Tracker": {
    Demo: CycleDemo,
    steps: ["Log the day a period starts", "See the phase and what is coming", "Your partner gets tips to help"],
  },
  "Love Notes": {
    Demo: NotesDemo,
    steps: ["Write a short, sweet note", "Send it to your partner", "They find it waiting for them"],
  },
};
