import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { Heart, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useMemories, type Memory } from "@/hooks/useMemories";
import { usePartnerMemories } from "@/hooks/usePartnerMemories";
import { useSignedMemoryPhotoUrls } from "@/hooks/useSignedMemoryPhotoUrls";

type TimelineMemory = Pick<Memory, "id" | "title" | "content" | "memory_date" | "photos" | "tags" | "is_favorite"> & {
  cover_photo?: string | null;
  sample?: boolean;
  /** the partner's name, on a memory they shared with you */
  from?: string;
};

// Palette-matched covers for memories without a photo (and for the sample entries).
const COVERS = [
  { background: "linear-gradient(135deg,#F8C19E 0%,#E18485 100%)", glyph: "🌅" },
  { background: "linear-gradient(135deg,#FAD99B 0%,#F79F89 100%)", glyph: "💌" },
  { background: "linear-gradient(135deg,#E8879B 0%,#B73A5C 100%)", glyph: "✨" },
  { background: "linear-gradient(135deg,#F79F89 0%,#B5485A 100%)", glyph: "🌹" },
  { background: "linear-gradient(135deg,#FFD1B0 0%,#C4506A 100%)", glyph: "💞" },
];

const SAMPLE_MEMORIES: TimelineMemory[] = [
  {
    id: "sample-1",
    title: "Our first sunset walk",
    content: "We lost track of time chasing the golden light along the pier, and you held my hand the whole way home.",
    memory_date: "2023-06-12",
    photos: [],
    tags: ["sunset", "first-date"],
    is_favorite: true,
    sample: true,
  },
  {
    id: "sample-2",
    title: "The little ramen place",
    content: "A rainy night, one shared umbrella, and the best noodles of our lives. We still talk about it.",
    memory_date: "2023-09-03",
    photos: [],
    tags: ["dinner", "rainy-day"],
    is_favorite: false,
    sample: true,
  },
  {
    id: "sample-3",
    title: "Anniversary surprise",
    content: "A handwritten letter under my pillow and a weekend away I never saw coming. Best. Year. Ever.",
    memory_date: "2024-02-14",
    photos: [],
    tags: ["anniversary", "travel"],
    is_favorite: true,
    sample: true,
  },
];

const formatDate = (iso: string, pattern: string) => {
  try {
    return format(parseISO(iso), pattern);
  } catch {
    return "";
  }
};

const TimelineCard = ({ memory, index }: { memory: TimelineMemory; index: number }) => {
  const [imgFailed, setImgFailed] = useState(false);

  // Photos live in a private bucket as storage paths; resolve them to signed URLs
  // (same approach as the dashboard's MemoryCard).
  const photoInputs = useMemo(() => {
    const paths = [...(memory.photos ?? [])];
    if (memory.cover_photo && !paths.includes(memory.cover_photo)) paths.unshift(memory.cover_photo);
    return paths.map((p) => ({ url: p, memoryId: memory.id, memoryTitle: memory.title }));
  }, [memory]);
  const signed = useSignedMemoryPhotoUrls(photoInputs);

  const coverPath = memory.cover_photo || memory.photos?.[0];
  const coverUrl = coverPath ? signed[coverPath] || (coverPath.startsWith("http") ? coverPath : undefined) : undefined;
  const fallback = COVERS[index % COVERS.length];
  const tags = (memory.tags ?? []).slice(0, 3);

  return (
    <article className="group relative overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft transition duration-300 hover:-translate-y-1.5 hover:shadow-romantic">
      <div className="relative aspect-[16/9] overflow-hidden">
        {coverUrl && !imgFailed ? (
          <img
            src={coverUrl}
            alt={memory.title}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
          />
        ) : (
          <div
            className="grid h-full w-full place-items-center transition-transform duration-700 group-hover:scale-110"
            style={{ background: fallback.background }}
            aria-hidden
          >
            <span className="select-none text-5xl opacity-50 drop-shadow-sm">{fallback.glyph}</span>
          </div>
        )}
        {/* Darken the bottom of real photos only; the palette covers are already rich. */}
        {coverUrl && !imgFailed && (
          <div className="absolute inset-0 bg-gradient-to-t from-[#4A2330]/45 via-transparent to-transparent" aria-hidden />
        )}

        <div className="absolute left-2.5 top-2.5 flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3E8]/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#4A2330] shadow-sm backdrop-blur">
            <CalendarDays className="h-3 w-3 text-primary" aria-hidden />
            {formatDate(memory.memory_date, "MMM d, yyyy")}
          </span>
          {memory.from && (
            <span data-timeline-from className="rounded-full bg-[#FFF3E8]/90 px-2.5 py-0.5 text-[11px] font-bold text-primary shadow-sm backdrop-blur">
              From {memory.from}
            </span>
          )}
          {memory.sample && (
            <span className="rounded-full bg-[#4A2330]/70 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#FFF3E8] backdrop-blur">
              Sample
            </span>
          )}
        </div>

        {memory.is_favorite && (
          <span
            className="absolute right-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-full bg-[#FFF3E8]/90 text-primary shadow-sm backdrop-blur"
            title="Favorite"
          >
            <Heart className="h-3.5 w-3.5 fill-current" aria-label="Favorite" />
          </span>
        )}
      </div>

      <div className="p-4">
        <h3 className="font-serif text-lg font-bold leading-snug text-foreground transition-colors group-hover:text-primary">
          {memory.title}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {memory.content || "A beautiful memory without words..."}
        </p>
        {tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-medium text-[#A02B4B]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
};

const Timeline = () => {
  const { user } = useAuth();
  const { memories: mine } = useMemories();
  const { name: partnerName, memories: theirs } = usePartnerMemories();
  const navigate = useNavigate();

  // the latest 6 of both of you, as a preview
  const previewMemories: TimelineMemory[] = useMemo(
    () => [...mine, ...theirs.map((m) => ({ ...m, from: partnerName ?? "partner" }))]
      .sort((a, b) => (b.memory_date || "").localeCompare(a.memory_date || ""))
      .slice(0, 6),
    [mine, theirs, partnerName]
  );
  const hasMemories = !!user && previewMemories.length > 0;
  const items: TimelineMemory[] = hasMemories ? previewMemories : SAMPLE_MEMORIES;

  const handleGetStarted = () => {
    if (user) {
      navigate("/dashboard");
    } else {
      navigate("/auth");
    }
  };

  return (
    <section className="bg-background py-20">
      <div className="container mx-auto px-4">
        <div className="mb-10 text-center animate-fade-in">
          <h2 className="mb-4 font-serif text-3xl font-bold text-foreground lg:text-4xl">
            {user ? "Your Beautiful" : "Your Future"}
            <span className="block text-primary">Memory Timeline</span>
          </h2>
          <p className="mx-auto max-w-2xl text-lg leading-relaxed text-muted-foreground">
            {user
              ? "Every moment tells a story. Here are some of your most recent memories."
              : "Every moment tells a story. Start creating your beautiful love journal today."}
          </p>
        </div>

        {/* Vertical timeline: line + dots, cards alternate sides on wide screens */}
        <ol className="relative mx-auto max-w-4xl">
          <span
            aria-hidden
            className="absolute bottom-2 left-4 top-2 w-px bg-gradient-to-b from-transparent via-[#E18485] to-transparent md:left-1/2"
          />
          {items.map((memory, index) => {
            const right = index % 2 === 1;
            return (
              <li
                key={memory.id}
                // On wide screens each row tucks up under the previous card (opposite column), giving a compact zigzag.
                className={`relative animate-fade-in pb-8 pl-12 last:pb-0 md:grid md:grid-cols-2 md:gap-14 md:pb-0 md:pl-0 ${
                  index > 0 ? "md:-mt-24" : ""
                }`}
                style={{ animationDelay: `${index * 150}ms` }}
              >
                <span
                  aria-hidden
                  className="absolute left-4 top-8 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-primary ring-4 ring-background md:left-1/2"
                />
                <div className={right ? "md:col-start-2" : "md:col-start-1"}>
                  <TimelineCard memory={memory} index={index} />
                </div>
              </li>
            );
          })}
        </ol>

        {hasMemories ? (
          <div className="mt-10 text-center">
            <Button
              variant="romantic"
              size="lg"
              className="font-serif text-lg px-8"
              onClick={() => navigate("/dashboard/memories")}
            >
              View All Memories
            </Button>
          </div>
        ) : (
          <div className="mt-10 text-center">
            <p className="mx-auto mb-6 max-w-md text-muted-foreground">
              {user
                ? "These are samples. Create your first memory and it will appear here!"
                : "These are samples. Sign up to start building your own love story."}
            </p>
            <Button
              variant="romantic"
              size="lg"
              className="font-serif text-lg px-8"
              onClick={handleGetStarted}
            >
              {user ? "Create Your First Memory" : "Start Your Journey"}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
};

export default Timeline;
