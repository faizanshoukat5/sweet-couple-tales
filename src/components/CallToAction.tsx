import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CtaBoy, CtaGirl, CtaGirlHand, CtaPictureCouple, CtaPictureRow } from "@/components/CtaCouple";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";

// The block takes turns: each visit to the home page shows the next of these.
const SCENES = [
  {
    art: "peek" as const,
    title: ["Ready to Start Your", "Love Story Journal?"],
    text: "Join thousands of couples who are already preserving their beautiful memories. Your love story deserves to be remembered forever.",
  },
  {
    art: "plan" as const,
    title: ["Our Next", "Chapter"],
    text: "Plan dates, milestones, and cozy nights together.",
    button: "Start Planning",
    page: "/dashboard/calendar",
  },
  {
    art: "cocoa" as const,
    title: ["Shared", "Memories"],
    text: "Save photos, notes, and inside jokes in one spot.",
    button: "Open Journal",
    page: "/dashboard/memories",
  },
];

const LAST_SHOWN = "cta-scene";

const nextScene = () => {
  try {
    const last = Number(localStorage.getItem(LAST_SHOWN) ?? -1);
    return Number.isInteger(last) && last >= -1 ? (last + 1) % SCENES.length : 0;
  } catch {
    return 0; // storage blocked: always the first one
  }
};

const CallToAction = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [index] = useState(nextScene);
  const scene = SCENES[index];

  useEffect(() => {
    try {
      localStorage.setItem(LAST_SHOWN, String(index));
    } catch {
      /* storage blocked */
    }
  }, [index]);

  const handleClick = () => {
    if (!user) {
      navigate('/auth');
    } else if (scene.art === "peek") {
      navigate('/dashboard', { state: { openCreate: true } });
    } else {
      navigate(scene.page);
    }
  };

  const peek = scene.art === "peek";

  return (
    // --w sets how big the couple is drawn; padding and positions are worked out from it.
    // The card must reach down past the straight edges in the first couple's pictures, so change these together.
    <section
      className={`overflow-hidden bg-gradient-hero pt-16 [--u:calc(var(--w)/370)] [--w:clamp(250px,25vw,320px)] ${
        peek
          ? "[--pad:calc(var(--w)*0.235)] lg:pb-[var(--pad)] lg:pt-[calc(var(--w)*0.3)]"
          : `lg:py-[calc(var(--u)*129)] ${scene.art === "cocoa" ? "pb-8" : ""}`
      }`}
    >
      <div className="container mx-auto px-4">
        <div className="relative mx-auto max-w-2xl lg:max-w-xl xl:max-w-2xl">
          {scene.art === "peek" ? (
            <>
              {/* wide screens: they peek out from behind the card */}
              <CtaBoy className="pointer-events-none absolute bottom-[calc(var(--pad)*-1)] left-[calc(3px-var(--w)*0.804)] hidden w-[var(--w)] lg:block" />
              <CtaGirl className="pointer-events-none absolute bottom-[calc(var(--pad)*-1)] left-[calc(100%-var(--w)*0.2375-3px)] hidden w-[calc(var(--w)*1.017)] lg:block" />
              <CtaGirlHand className="absolute bottom-[calc(var(--pad)*-1)] left-[calc(100%-var(--w)*0.2375-3px)] z-20 hidden w-[calc(var(--w)*1.017)] lg:block" />
            </>
          ) : (
            <CtaPictureCouple scene={scene.art} />
          )}
          <Card
            className={`relative z-10 bg-card border-border/50 shadow-romantic ${
              peek ? "lg:flex lg:min-h-[calc(var(--w)*0.99)] lg:flex-col lg:justify-center" : "lg:rounded-3xl"
            }`}
          >
            <CardContent className={`p-7 text-center sm:p-12 ${peek ? "lg:p-10" : "lg:px-24"}`}>
              <div className="animate-fade-in">
                <h2 className="font-serif text-4xl lg:text-5xl font-bold text-foreground mb-6">
                  {scene.title[0]}
                  <span className="text-primary block">{scene.title[1]}</span>
                </h2>

                <p className="text-xl text-muted-foreground mb-8 leading-relaxed max-w-2xl mx-auto">{scene.text}</p>

                <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                  <Button
                    variant="romantic"
                    size="lg"
                    className="text-lg px-10 py-6 font-serif hover:scale-105 transition-all duration-300 shadow-lg hover:shadow-xl group"
                    onClick={handleClick}
                  >
                    <span className="group-hover:animate-pulse">
                      {scene.art === "peek" ? (user ? "Create Your First Memory" : "Create Account - It's Free") : scene.button}
                    </span>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      {/* small screens: no room beside the card, so they go underneath it */}
      {scene.art === "peek" ? (
        <div className="mt-4 flex items-end justify-between [--m:min(46vw,230px)] lg:hidden">
          <CtaGirl className="ml-[calc(var(--m)*-0.238)] w-[calc(var(--m)*1.017)]" />
          <CtaBoy className="mr-[calc(var(--m)*-0.2)] w-[var(--m)]" />
        </div>
      ) : (
        <div className={`mt-6 flex items-end justify-between gap-2 [--s:calc(min(45vw,230px)/370)] lg:hidden ${scene.art === "cocoa" ? "px-2" : ""}`}>
          <CtaPictureRow scene={scene.art} />
        </div>
      )}
    </section>
  );
};

export default CallToAction;
