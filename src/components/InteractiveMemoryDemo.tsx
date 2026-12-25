import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, KeyboardEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { Calendar, Camera, Check, ChevronLeft, ChevronRight, Heart, ImagePlus, PenLine, Sparkles, Square, Tag, Timer, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { Burst, CONFETTI } from "./FeatureDemos";
import { DEMO_FEATURES } from "./demoFeatures";
import "./InteractiveMemoryDemo.css";

/**
 * "See How Easy It Is": a four-step memory builder that is live from the first glance (no "start demo" gate).
 * A journal-page preview builds up as the visitor types, a real stopwatch times them, and at the end the page
 * asks, warmly, for the sign-up. Nothing is saved anywhere, and photos picked from the visitor's device never leave it.
 */

const MAX_PHOTOS = 3;
const MAX_TAGS = 6;
const MAX_FILE_MB = 15;

type Photo = { id: string; label: string; emoji?: string; bg?: string; src?: string };
type Draft = { title: string; story: string; mood: string | null; photos: Photo[]; tags: string[] };
const EMPTY: Draft = { title: "", story: "", mood: null, photos: [], tags: [] };

const STEPS = [
  { key: "title", short: "Title", title: "Add a Title", description: "Give your memory a beautiful name", Icon: Sparkles },
  { key: "story", short: "Story", title: "Share Your Story", description: "Write about what made this moment special", Icon: PenLine },
  { key: "photos", short: "Photos", title: "Add Photos", description: "Upload photos to preserve the visual memories", Icon: Camera },
  { key: "tags", short: "Tags", title: "Tag & Organize", description: "Add tags to easily find this memory later", Icon: Tag },
] as const;

// Sample "photos" are drawn with gradients, so the demo never waits on (or sends requests to) an image host.
const SCENES: Photo[] = [
  { id: "scene-sunset", label: "Sunset", emoji: "🌅", bg: "linear-gradient(160deg,#FFC38A 0%,#FF7E8B 55%,#8E4A9E 100%)" },
  { id: "scene-beach", label: "Beach day", emoji: "🏖️", bg: "linear-gradient(170deg,#8FD3F4 0%,#CFEFF0 50%,#F6E3B4 100%)" },
  { id: "scene-cafe", label: "Café date", emoji: "☕", bg: "linear-gradient(160deg,#F2C9A5 0%,#C98B62 60%,#8A5638 100%)" },
];
const TITLE_IDEAS = ["Our first date", "Sunday morning", "Sunset by the sea"];
const STORY_IDEAS = [
  "We lost track of time, laughed until our cheeks hurt, and I knew this was a moment I never wanted to forget.",
  "Nothing fancy — just us, good food and the best conversation of the whole week.",
  "It rained the entire day and somehow that made it perfect.",
];
const MOODS = [
  { e: "🥰", l: "loved" },
  { e: "😍", l: "smitten" },
  { e: "😊", l: "happy" },
  { e: "🥹", l: "touched" },
  { e: "🤩", l: "thrilled" },
];
const TAG_IDEAS = ["romantic", "dinner", "beach", "anniversary", "sunset", "special"];
const AUTO = {
  title: "Our first sunset together",
  story: "We lost track of time, laughed until our cheeks hurt, and I knew this was a moment I never wanted to forget.",
  tags: ["sunset", "romantic", "us"],
};

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
const inWords = (ms: number) => {
  const s = Math.max(1, Math.round(ms / 1000));
  return s < 60 ? `${s} second${s === 1 ? "" : "s"}` : `${Math.floor(s / 60)} min ${s % 60}s`;
};

function PhotoTile({ photo, className }: { photo: Photo; className?: string }) {
  return (
    <div className={cn("easy-pop relative min-h-0 overflow-hidden", className)} style={photo.bg ? { background: photo.bg } : undefined}>
      {photo.src ? (
        <img src={photo.src} alt={photo.label} className="h-full w-full object-cover" draggable={false} />
      ) : (
        <>
          <span aria-hidden className="absolute inset-0 grid place-items-center text-5xl drop-shadow">{photo.emoji}</span>
          <span className="absolute bottom-1.5 left-2 text-[11px] font-semibold text-white/95 drop-shadow">{photo.label}</span>
        </>
      )}
    </div>
  );
}

const InteractiveMemoryDemo = () => {
  const reduce = !!useReducedMotion();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [tagText, setTagText] = useState("");
  const [started, setStarted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [finished, setFinished] = useState<{ ms: number; by: "you" | "auto" } | null>(null);
  const [auto, setAuto] = useState(false);
  const [bump, setBump] = useState(0); // changes whenever the preview should flash a shine
  const [confetti, setConfetti] = useState(false);
  const [fileNote, setFileNote] = useState<string | null>(null);

  const startedAt = useRef<number | null>(null);
  const runRef = useRef(0); // which "fill it in for me" run is current; a new number cancels the old one
  const urls = useRef(new Set<string>()); // object URLs of the visitor's own photos, so they can be released
  const fileRef = useRef<HTMLInputElement>(null);
  const ideas = useRef({ story: 0 });
  const today = useMemo(() => new Date().toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }), []);

  const pop = useCallback(() => setBump((b) => b + 1), []);
  const markStarted = useCallback(() => {
    if (startedAt.current === null) {
      startedAt.current = Date.now();
      setStarted(true);
    }
  }, []);
  const cancelAuto = useCallback(() => {
    runRef.current += 1;
    setAuto(false);
  }, []);
  const clearConfetti = useCallback(() => setConfetti(false), []);

  // stopwatch
  useEffect(() => {
    if (!started || finished) return;
    const id = window.setInterval(() => setElapsed(Date.now() - (startedAt.current ?? Date.now())), 500);
    return () => window.clearInterval(id);
  }, [started, finished]);

  // leaving the page: stop any auto-fill and let go of the visitor's photos
  useEffect(() => {
    const live = urls.current;
    return () => {
      runRef.current = -1;
      live.forEach((u) => URL.revokeObjectURL(u));
      live.clear();
    };
  }, []);

  const done = [draft.title.trim() !== "", draft.story.trim() !== "", draft.photos.length > 0, draft.tags.length > 0];

  const patch = (p: Partial<Draft>) => {
    markStarted();
    setDraft((d) => ({ ...d, ...p }));
  };

  const addPhoto = useCallback(
    (p: Photo) => {
      markStarted();
      pop();
      setDraft((d) => (d.photos.length >= MAX_PHOTOS || d.photos.some((x) => x.id === p.id) ? d : { ...d, photos: [...d.photos, p] }));
    },
    [markStarted, pop],
  );
  const removePhoto = (id: string) => {
    const p = draft.photos.find((x) => x.id === id);
    if (p?.src) {
      URL.revokeObjectURL(p.src);
      urls.current.delete(p.src);
    }
    setDraft((d) => ({ ...d, photos: d.photos.filter((x) => x.id !== id) }));
    setFileNote(null);
    pop();
  };
  const toggleScene = (s: Photo) => {
    setFileNote(null);
    if (draft.photos.some((x) => x.id === s.id)) removePhoto(s.id);
    else addPhoto(s);
  };

  const onFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    let room = MAX_PHOTOS - draft.photos.length;
    let note: string | null = null;
    for (const f of files) {
      if (!f.type.startsWith("image/")) {
        note = "Only image files can be added.";
        continue;
      }
      if (f.size > MAX_FILE_MB * 1024 * 1024) {
        note = `Please choose a photo under ${MAX_FILE_MB} MB.`;
        continue;
      }
      if (room <= 0) {
        note = `That's the maximum of ${MAX_PHOTOS} photos for a memory.`;
        break;
      }
      const src = URL.createObjectURL(f);
      urls.current.add(src);
      addPhoto({ id: `up-${src}`, label: "Your photo", src });
      room -= 1;
    }
    setFileNote(note);
  };

  const addTags = useCallback(
    (raw: string) => {
      const incoming = raw.split(",").map((t) => t.trim().toLowerCase().slice(0, 20)).filter(Boolean);
      if (!incoming.length) return;
      markStarted();
      pop();
      setDraft((d) => {
        const next = [...d.tags];
        for (const t of incoming) if (next.length < MAX_TAGS && !next.includes(t)) next.push(t);
        return { ...d, tags: next };
      });
    },
    [markStarted, pop],
  );
  const onTagChange = (v: string) => {
    if (v.includes(",")) {
      addTags(v);
      setTagText("");
    } else setTagText(v);
  };

  const goStep = (i: number) => {
    cancelAuto();
    setStep(Math.max(0, Math.min(STEPS.length - 1, i)));
    pop();
  };

  const finish = useCallback(
    (by: "you" | "auto") => {
      const ms = startedAt.current ? Date.now() - startedAt.current : 0;
      setElapsed(ms);
      setFinished({ ms, by });
      setAuto(false);
      pop();
      if (!reduce) setConfetti(true);
    },
    [pop, reduce],
  );

  const reset = useCallback(() => {
    runRef.current += 1;
    urls.current.forEach((u) => URL.revokeObjectURL(u));
    urls.current.clear();
    startedAt.current = null;
    setAuto(false);
    setDraft(EMPTY);
    setTagText("");
    setStep(0);
    setStarted(false);
    setElapsed(0);
    setFinished(null);
    setConfetti(false);
    setFileNote(null);
    pop();
  }, [pop]);

  // "Fill it in for me": types a whole memory out, step by step. Any click on the steps, or Stop, cancels it.
  const runAuto = async () => {
    reset();
    const id = ++runRef.current;
    setAuto(true);
    const wait = (ms: number) =>
      new Promise<void>((resolve, reject) =>
        window.setTimeout(() => (runRef.current === id ? resolve() : reject(new Error("cancelled"))), reduce ? Math.min(ms, 40) : ms),
      );
    const type = async (field: "title" | "story", text: string, every: number) => {
      for (const ch of text) {
        setDraft((d) => ({ ...d, [field]: d[field] + ch }));
        await wait(every);
      }
    };
    try {
      markStarted();
      await wait(350);
      await type("title", AUTO.title, 55);
      await wait(450);
      setStep(1);
      pop();
      await wait(450);
      await type("story", AUTO.story, 18);
      setDraft((d) => ({ ...d, mood: "🥰" }));
      pop();
      await wait(600);
      setStep(2);
      pop();
      await wait(500);
      addPhoto(SCENES[0]);
      await wait(600);
      addPhoto(SCENES[1]);
      await wait(600);
      setStep(3);
      pop();
      await wait(450);
      for (const t of AUTO.tags) {
        addTags(t);
        await wait(400);
      }
      await wait(600);
      finish("auto");
    } catch {
      /* cancelled by the visitor */
    }
  };

  const cta = () => (user ? navigate("/dashboard") : navigate("/auth", { state: { tab: "signup" } }));
  const ctaLabel = user ? "Open my dashboard" : "Create my free account";
  const cur = STEPS[step];
  const photoCount = draft.photos.length;

  return (
    <section className="easy-section pb-14 pt-28">
      <div className="container relative mx-auto max-w-6xl px-4">
        {/* Header */}
        <div className="mb-10 text-center">
          <div className="mb-5 flex justify-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/70 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#A02B4B] shadow-[0_8px_24px_-14px_rgba(160,43,75,0.7)] ring-1 ring-white/80 backdrop-blur-sm">
              <span className="relative flex h-2 w-2" aria-hidden>
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#B73158] opacity-70 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#B73158]" />
              </span>
              Live demo · 4 quick steps
            </span>
          </div>
          <h2 className="mb-4 font-serif text-4xl font-bold text-foreground lg:text-5xl">See How Easy It Is</h2>
          <p className="mx-auto max-w-2xl text-xl text-muted-foreground">
            Try our interactive demo to experience how simple and beautiful creating memories can be
          </p>
        </div>

        {/* Steps */}
        <ol className="mx-auto mb-10 flex max-w-2xl items-start" aria-label="Steps">
          {STEPS.map((s, i) => {
            const reached = i <= step || !!finished;
            return (
              <li key={s.key} className="relative flex flex-1 flex-col items-center">
                {i > 0 && (
                  <span aria-hidden className="easy-line">
                    <span className="easy-line-fill" data-on={reached} />
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => goStep(i)}
                  aria-current={i === step && !finished ? "step" : undefined}
                  aria-label={`Step ${i + 1}: ${s.short}${done[i] ? " (done)" : ""}`}
                  className="easy-node"
                  data-reached={reached}
                  data-current={i === step && !finished}
                >
                  {done[i] ? <Check className="h-5 w-5" /> : <s.Icon className="h-5 w-5" />}
                </button>
                <span className={cn("mt-2 text-xs font-semibold sm:text-sm", reached ? "text-[#8E2441]" : "text-[#8A4A5C]/70")}>{s.short}</span>
              </li>
            );
          })}
        </ol>

        <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-10">
          {/* ───────── the builder ───────── */}
          <div className="relative">
            <div className="overflow-hidden rounded-3xl bg-white/85 shadow-[0_30px_70px_-34px_rgba(160,43,75,0.55)] ring-1 ring-white/80 backdrop-blur">
              <div className="flex items-start justify-between gap-3 bg-gradient-romantic px-6 py-5 text-white">
                <div className="min-w-0">
                  <h3 className="flex items-center gap-2 text-lg font-semibold">
                    {finished ? <Sparkles className="h-5 w-5" /> : <cur.Icon className="h-5 w-5" />}
                    {finished ? "Your memory is ready" : cur.title}
                  </h3>
                  <p className="text-sm text-[#FFE4D2]">{finished ? "Here's how it looks" : cur.description}</p>
                </div>
                {started && (
                  <span
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold tabular-nums"
                    aria-label={`Time so far: ${clock(elapsed)}`}
                    data-testid="stopwatch"
                  >
                    <Timer className="h-3.5 w-3.5" aria-hidden /> {clock(finished ? finished.ms : elapsed)}
                  </span>
                )}
              </div>

              {finished ? (
                <div className="px-6 py-10 text-center">
                  <div className="easy-pop text-5xl" aria-hidden>🎉</div>
                  <h3 className="mt-3 font-serif text-2xl font-bold text-[#4A2330]">
                    {finished.by === "you" ? `You made a memory in ${inWords(finished.ms)}!` : `Filled in ${inWords(finished.ms)} — now try it with yours!`}
                  </h3>
                  <p className="mx-auto mt-2 max-w-sm text-[#66283A]">
                    This was just a preview — nothing was saved. Create a free account to keep your memories for real.
                  </p>
                  <button type="button" className="easy-cta-btn mt-6" onClick={cta}>
                    {ctaLabel} <span aria-hidden>→</span>
                  </button>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
                    <Link to="/demo?try=chat" className="text-sm font-medium text-[#B73158] underline-offset-4 hover:underline">
                      Try the chat next →
                    </Link>
                    <button type="button" onClick={reset} className="text-sm font-medium text-[#B73158] underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B73158]">
                      Make another
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="min-h-[230px] p-6 sm:min-h-[300px]">
                    {step === 0 && (
                      <div className="space-y-4">
                        <div className="relative">
                          {!started && (
                            <span aria-hidden className="easy-hint">
                              Start here ↓
                            </span>
                          )}
                          <label htmlFor="easy-title" className="sr-only">Memory title</label>
                          <Input
                            id="easy-title"
                            placeholder="Our romantic dinner at the beach"
                            value={draft.title}
                            maxLength={60}
                            readOnly={auto}
                            onChange={(e) => patch({ title: e.target.value })}
                            onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                              if (e.key === "Enter" && draft.title.trim()) {
                                e.preventDefault();
                                goStep(1);
                              }
                            }}
                            className="h-12 text-lg"
                          />
                        </div>
                        <div>
                          <p className="mb-2 text-sm text-muted-foreground">Need an idea? Tap one:</p>
                          <div className="flex flex-wrap gap-2">
                            {TITLE_IDEAS.map((t) => (
                              <button key={t} type="button" onClick={() => patch({ title: t })} className="easy-chip">
                                {t}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {step === 1 && (
                      <div className="space-y-4">
                        <label htmlFor="easy-story" className="sr-only">Your story</label>
                        <Textarea
                          id="easy-story"
                          placeholder="The sunset was perfect, and we laughed until our cheeks hurt. This was the moment I knew..."
                          value={draft.story}
                          rows={4}
                          maxLength={220}
                          readOnly={auto}
                          onChange={(e) => patch({ story: e.target.value })}
                          className="text-base"
                        />
                        <div className="flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              patch({ story: STORY_IDEAS[ideas.current.story++ % STORY_IDEAS.length] });
                              pop();
                            }}
                            className="easy-chip"
                          >
                            💡 Use an idea
                          </button>
                          <span className="text-xs tabular-nums text-muted-foreground">{draft.story.length}/220</span>
                        </div>
                        <div>
                          <p className="mb-2 text-sm text-muted-foreground">How did it feel?</p>
                          <div className="flex gap-2" role="group" aria-label="Mood">
                            {MOODS.map((m) => (
                              <button
                                key={m.l}
                                type="button"
                                aria-label={m.l}
                                aria-pressed={draft.mood === m.e}
                                onClick={() => {
                                  patch({ mood: draft.mood === m.e ? null : m.e });
                                  pop();
                                }}
                                className={cn("easy-mood", draft.mood === m.e && "easy-mood-on")}
                              >
                                {m.e}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {step === 2 && (
                      <div className="space-y-4">
                        <p className="text-sm text-muted-foreground">Tap a sample photo to add it, or add one of your own:</p>
                        <div className="grid grid-cols-3 gap-2">
                          {SCENES.map((s) => {
                            const on = draft.photos.some((x) => x.id === s.id);
                            return (
                              <button
                                key={s.id}
                                type="button"
                                aria-pressed={on}
                                aria-label={`${on ? "Remove" : "Add"} sample photo: ${s.label}`}
                                onClick={() => toggleScene(s)}
                                className={cn("relative h-24 overflow-hidden rounded-xl ring-2 transition hover:scale-[1.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B73158]", on ? "ring-[#B73158]" : "ring-transparent")}
                                style={{ background: s.bg }}
                              >
                                <span aria-hidden className="absolute inset-0 grid place-items-center text-4xl">{s.emoji}</span>
                                <span className="absolute bottom-1 left-1.5 text-[11px] font-semibold text-white drop-shadow">{s.label}</span>
                                {on && (
                                  <span aria-hidden className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-[#B73158] text-white">
                                    <Check className="h-3 w-3" />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <input ref={fileRef} type="file" accept="image/*" multiple className="sr-only" aria-label="Add your own photos" onChange={onFiles} tabIndex={-1} />
                          <button type="button" onClick={() => fileRef.current?.click()} className="easy-chip inline-flex items-center gap-1.5">
                            <ImagePlus className="h-4 w-4" aria-hidden /> Add your own photo
                          </button>
                          <span className="text-xs text-muted-foreground">Photos stay on your device — nothing is uploaded.</span>
                        </div>
                        {fileNote && <p role="status" className="text-xs font-medium text-[#B73158]">{fileNote}</p>}
                        {photoCount > 0 && (
                          <div>
                            <p className="mb-2 text-sm text-muted-foreground">Your photos ({photoCount}/{MAX_PHOTOS}):</p>
                            <div className="flex flex-wrap gap-2">
                              {draft.photos.map((p) => (
                                <div key={p.id} className="easy-pop relative h-16 w-16 overflow-hidden rounded-lg" style={p.bg ? { background: p.bg } : undefined}>
                                  {p.src ? <img src={p.src} alt={p.label} className="h-full w-full object-cover" /> : <span aria-hidden className="grid h-full place-items-center text-2xl">{p.emoji}</span>}
                                  <button
                                    type="button"
                                    onClick={() => removePhoto(p.id)}
                                    aria-label={`Remove photo: ${p.label}`}
                                    className="absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-[#4A2330]/80 text-white hover:bg-[#B73158]"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {step === 3 && (
                      <div className="space-y-4">
                        <div className="flex gap-2">
                          <label htmlFor="easy-tag" className="sr-only">Add a tag</label>
                          <Input
                            id="easy-tag"
                            placeholder="Type a tag, then press Enter"
                            value={tagText}
                            maxLength={24}
                            onChange={(e) => onTagChange(e.target.value)}
                            onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addTags(tagText);
                                setTagText("");
                              }
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              addTags(tagText);
                              setTagText("");
                            }}
                            className="easy-chip shrink-0 !px-4"
                          >
                            Add
                          </button>
                        </div>
                        {draft.tags.length > 0 && (
                          <div className="flex flex-wrap gap-2" aria-label="Your tags">
                            {draft.tags.map((t) => (
                              <span key={t} className="easy-pop inline-flex items-center gap-1 rounded-full bg-[#FFE1E6] px-3 py-1 text-sm font-medium text-[#8E2441]">
                                #{t}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDraft((d) => ({ ...d, tags: d.tags.filter((x) => x !== t) }));
                                    pop();
                                  }}
                                  aria-label={`Remove tag ${t}`}
                                  className="grid h-4 w-4 place-items-center rounded-full hover:bg-[#B73158] hover:text-white"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        <div>
                          <p className="mb-2 text-sm text-muted-foreground">Quick tags:</p>
                          <div className="flex flex-wrap gap-2">
                            {TAG_IDEAS.map((t) => (
                              <button key={t} type="button" onClick={() => addTags(t)} disabled={draft.tags.includes(t)} className="easy-chip disabled:opacity-40">
                                {t}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F2D6CB] bg-[#FFF8F4]/70 px-6 py-4">
                    <button type="button" onClick={() => goStep(step - 1)} disabled={step === 0} className="easy-ghost">
                      <ChevronLeft className="h-4 w-4" aria-hidden /> Back
                    </button>
                    {auto ? (
                      <button type="button" onClick={cancelAuto} className="easy-auto">
                        <Square className="h-3.5 w-3.5 fill-current" aria-hidden /> Stop
                      </button>
                    ) : (
                      <button type="button" onClick={runAuto} className="easy-auto">
                        <Sparkles className="h-4 w-4" aria-hidden /> Fill it in for me
                      </button>
                    )}
                    {step < STEPS.length - 1 ? (
                      <button type="button" onClick={() => goStep(step + 1)} className="easy-next">
                        Next <ChevronRight className="h-4 w-4" aria-hidden />
                      </button>
                    ) : (
                      <button type="button" onClick={() => finish("you")} disabled={!done.some(Boolean)} className="easy-next">
                        Finish <Sparkles className="h-4 w-4" aria-hidden />
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
            {confetti && <Burst x={50} y={22} set={CONFETTI} count={30} spread={190} size={1.2} onDone={clearConfetti} />}
          </div>

          {/* ───────── the live preview ───────── */}
          <div className="easy-float-wrap mx-auto w-full max-w-md lg:max-w-none">
            <article className="easy-card" data-done={!!finished} aria-label="Memory preview">
              <span aria-hidden className="easy-tape" />
              <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
                <span key={bump} className="easy-shine" />
              </span>
              {finished && <span aria-hidden className="easy-stamp">Ready ✓</span>}

              <div className="flex items-center justify-between text-xs text-[#8A4A5C]">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" aria-hidden /> {today}
                </span>
                {draft.mood && !finished && (
                  <span key={draft.mood} className="easy-pop text-2xl" aria-label={`Mood: ${MOODS.find((m) => m.e === draft.mood)?.l}`}>
                    {draft.mood}
                  </span>
                )}
              </div>

              <div className="mt-3">
                {photoCount > 0 ? (
                  <div
                    className={cn("grid h-44 gap-1.5 overflow-hidden rounded-xl", photoCount === 1 && "grid-cols-1", photoCount === 2 && "grid-cols-2", photoCount === 3 && "grid-cols-[1.4fr_1fr] grid-rows-2")}
                    data-testid="collage"
                  >
                    {draft.photos.map((p, i) => (
                      <PhotoTile key={p.id} photo={p} className={cn(photoCount === 3 && i === 0 && "row-span-2")} />
                    ))}
                  </div>
                ) : (
                  <div className="grid h-32 place-items-center rounded-xl border-2 border-dashed border-[#F0C9BD] bg-[#FFF3EC] text-sm text-[#B58C97]">
                    <span className="flex items-center gap-2">
                      <Camera className="h-4 w-4" aria-hidden /> Your photos will appear here
                    </span>
                  </div>
                )}
              </div>

              <h3 className={cn("mt-4 font-serif text-2xl leading-tight [overflow-wrap:anywhere]", draft.title ? "font-bold text-[#4A2330]" : "font-normal italic text-[#C9A8B1]")}>
                {draft.title || "Your memory title will appear here…"}
              </h3>
              <p className={cn("mt-2 min-h-[3.5rem] leading-relaxed [overflow-wrap:anywhere]", draft.story ? "text-[#4A2330]/85" : "italic text-[#C9A8B1]")}>
                {draft.story || "Your story will be displayed here as you type…"}
              </p>

              <div className="mt-4 flex min-h-[1.75rem] flex-wrap gap-2">
                {draft.tags.map((t) => (
                  <span key={t} className="easy-pop rounded-full bg-[#FFE1E6] px-3 py-1 text-xs font-medium text-[#8E2441]">
                    #{t}
                  </span>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-dashed border-[#F0C9BD] pt-3 text-xs text-[#8A4A5C]">
                <span>By you two</span>
                <Heart className={cn("h-4 w-4", finished ? "fill-[#B73158] text-[#B73158]" : "text-[#B73158]/50")} aria-hidden />
              </div>
            </article>
          </div>
        </div>

        <p className="mt-10 text-center text-sm text-[#66283A]/80">No account needed · Nothing you type is saved, and photos never leave your device</p>

        {/* the other features: each button opens the demo page on that one */}
        <nav aria-label="Try another feature" className="mx-auto mt-10 max-w-4xl rounded-[2rem] border border-white/80 bg-white/60 p-4 text-center shadow-[0_30px_60px_-40px_rgba(160,43,75,0.55)] sm:p-7">
          <h3 className="font-serif text-2xl font-bold text-foreground">That was one memory. Try the rest.</h3>
          <p className="mt-1 text-sm text-muted-foreground">Tap one to play with it.</p>
          <ul className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            {DEMO_FEATURES.filter((f) => f.key !== "memories").map((f) => (
              <li key={f.key}>
                <Link
                  to={`/demo?try=${f.key}`}
                  className="group flex h-full flex-col items-center gap-1 rounded-2xl bg-white px-2 py-3 shadow-sm ring-1 ring-[#F2D6CB] transition hover:-translate-y-1 hover:shadow-[0_18px_30px_-20px_rgba(160,43,75,0.8)] hover:ring-[#B73158]/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B73158]"
                >
                  <span aria-hidden className="text-2xl transition-transform group-hover:scale-125">{f.emoji}</span>
                  <span className="text-sm font-semibold text-[#4A2330]">{f.name}</span>
                  <span className="text-xs leading-tight text-[#8A4A5C]">{f.hint}</span>
                </Link>
              </li>
            ))}
            <li className="col-span-2 sm:col-span-4">
              <Link
                to="/demo"
                className="group flex items-center justify-center gap-2 rounded-2xl bg-gradient-romantic px-2 py-3 text-white shadow-[0_18px_30px_-20px_rgba(183,49,88,0.9)] transition hover:-translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B73158]"
              >
                <span className="text-sm font-semibold">Open the full demo</span>
                <span aria-hidden className="text-xl transition-transform group-hover:translate-x-1">→</span>
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </section>
  );
};

export default InteractiveMemoryDemo;
