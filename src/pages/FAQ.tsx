import React, { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import DashboardBackground from "@/components/DashboardBackground";
import SiteFooter from "@/components/SiteFooter";
import { CONTACT } from "@/lib/siteContact";

interface QA { id: string; question: string; answer: string; tags?: string[] }
interface Section { id: string; title: string; items: QA[] }

// Every answer describes what the app does today. Change the answer when the feature changes.
const sections: Section[] = [
  {
    id: "getting-started",
    title: "Getting Started",
    items: [
      { id: "what-is", question: "What is CoupleConnect?", answer: "A private place for two: chat, memories and albums, love notes, moods, quizzes, date ideas, a calendar with reminders and a cycle tracker." },
      { id: "signup", question: "How do we begin?", answer: "Create your account, then send your partner the invite link from Settings. They open it, sign up and press Connect. If they already have an account, you can also invite them by email in Settings, and they accept your request." },
      { id: "what-shared", question: "What do we share once we connect?", answer: "Chat, love notes and moods are between you two. Your partner sees your memories unless you turn sharing off, and they can see your albums and your cycle tracker. Your goals and your calendar dates are only yours." },
      { id: "mobile", question: "Does it work on a phone?", answer: "Yes. It works in your phone's browser. To use it like an app, choose 'Add to Home Screen' in the browser menu." },
      { id: "profile-setup", question: "What should we do first?", answer: "Add your name and photo, say when your story began, connect your partner, then save your first memory." },
    ]
  },
  {
    id: "memories-albums",
    title: "Memories & Albums",
    items: [
      { id: "create-memory", question: "How do I create a memory?", answer: "Tap Add a memory on your home page. Give it a title and a date, add a few words, photos and tags if you like, then save." },
      { id: "share-memory", question: "Does my partner see my memories?", answer: "Yes, unless you turn off 'Share with my partner' on that memory." },
      { id: "albums", question: "What's the difference between albums and memories?", answer: "A memory is one moment, with its words, photos and date. An album is a collection you name yourself, holding memories and extra photos. Your partner can look at your albums, but not at memories you have not shared." },
      { id: "export-album", question: "Can I save an album as a PDF?", answer: "Yes. Open the album and tap PDF." },
      { id: "favorites", question: "How do favourites work?", answer: "Tap the heart on a memory. The Favourites button on the Memories page then shows only those." },
      { id: "search-filter", question: "How do I find something fast?", answer: "On the Memories page, type in the search box, or tap Favourites or one of your tags. You can also sort by newest, oldest or favourites." },
    ]
  },
  {
    id: "chat-communication",
    title: "Chat & Voice Messages",
    items: [
      { id: "chat-realtime", question: "Is chat instant?", answer: "Yes. Messages appear straight away, and you can see when your partner is online or typing." },
      { id: "status-icons", question: "What do the ticks mean?", answer: "A clock means sending. One grey tick: sent. Two grey ticks: delivered to your partner. Two blue ticks: read." },
      { id: "voice", question: "How do voice messages work?", answer: "Tap the microphone, record, listen back if you like, then send." },
      { id: "attachments", question: "What else can we send?", answer: "Photos and documents, up to 10 MB each. You can also reply to a message or react to it with an emoji: just tap the message." },
      { id: "failed-messages", question: "What if a message fails?", answer: "You will see 'Failed to send' and your words go back into the box, so you can try again." },
    ]
  },
  {
    id: "emotional-connection",
    title: "Love Notes, Moods & Goals",
    items: [
      { id: "love-notes", question: "What are Love Notes?", answer: "Short sweet messages you write for each other. Each day your home page shows one from your partner. Until they write one, you see one of ours." },
      { id: "mood-tracker", question: "How do moods work?", answer: "Tap how you feel today. Your partner sees it, and Mood history shows the last 7 days." },
      { id: "goals", question: "Do we share goals?", answer: "Not yet. Goals are your own list: add things you want to do and tick them off. Your partner cannot see your list." },
      { id: "calendar", question: "Is the calendar shared?", answer: "Not yet. Each of you adds your own dates, and gets reminders for them when notifications are on." },
      { id: "date-ideas", question: "Where do date ideas come from?", answer: "Browse our ideas or add your own. Ideas you add can be seen by other CoupleConnect users, so keep private details out of them." },
    ]
  },
  {
    id: "cycle-tracker",
    title: "Cycle Tracker",
    items: [
      { id: "cycle-who-logs", question: "Who logs the cycle?", answer: "If your profile says female, you log your period dates and see your phase, expected dates and food tips. If it says male, you see your partner's tracker but cannot change it." },
      { id: "cycle-who-sees", question: "Who can see the cycle tracker?", answer: "You and your connected partner. Your partner sees everything you log there: dates, history, mood, symptoms and notes." },
      { id: "cycle-medical", question: "Can I rely on the dates?", answer: "They are estimates, not medical advice. Do not use them as birth control." },
    ]
  },
  {
    id: "quizzes-insights",
    title: "Quizzes",
    items: [
      { id: "custom-quizzes", question: "Can we make our own quiz?", answer: "Yes. In the Love language quiz, customise your quiz: write your own questions and answer choices for your partner, then see what they picked." },
      { id: "love-language", question: "Does my partner see my Love Language result?", answer: "Only if you share it. Your latest result is saved." },
    ]
  },
  {
    id: "privacy-security",
    title: "Privacy & Security",
    items: [
      { id: "private", question: "Who can see our data?", answer: "What you write and upload is for you, and for your partner where you share it. The one exception: date ideas you add can be seen by other CoupleConnect users." },
      { id: "encryption", question: "Is data encrypted?", answer: "Yes, while it travels and where it is stored. It is not end-to-end encrypted. Our Privacy Policy explains more." },
      { id: "auth", question: "How do we sign in?", answer: "With your email and password, or with Google." },
      { id: "backups", question: "Can we keep our own copy?", answer: "Yes. On the Memories page, press Memory book to save a PDF with your photos and words, or download all your photos at once." },
      { id: "delete-account", question: "Can I delete my account?", answer: "Yes, in Settings under Your account. It removes your memories and photos, and the chat and love notes between you two. It cannot be undone." },
    ]
  },
  {
    id: "notifications",
    title: "Notifications & Reminders",
    items: [
      { id: "enable-notifications", question: "How do we turn on notifications?", answer: "Open Settings, find Notifications and press Turn on, then Send a test. On an iPhone, first add CoupleConnect to your Home Screen." },
      { id: "types", question: "What notifications are sent?", answer: "New chat messages, and reminders for the dates in your calendar." },
      { id: "troubleshoot-notify", question: "Why am I not seeing notifications?", answer: "Check that notifications are allowed for this site in your browser and phone settings, and that Focus or Do Not Disturb is off. Then press Send a test in Settings." },
    ]
  },
  {
    id: "troubleshooting",
    title: "Troubleshooting",
    items: [
      { id: "chat-issues", question: "Chat not updating?", answer: "Check your internet and refresh the page. Also check in Settings that you are still connected to your partner. If it keeps happening, write to us." },
      { id: "upload-fail", question: "Photo upload failed?", answer: "Check your internet and try again with fewer photos at once." },
      { id: "sync-lag", question: "Why do things feel slow?", answer: "It is usually a weak connection. Refresh the page, or try another network." },
      { id: "auth-expired", question: "I was signed out. What now?", answer: "Just sign in again. If you forgot your password, press Forgot password on the sign-in page." },
    ]
  },
  {
    id: "feedback",
    title: "Feedback",
    items: [
      { id: "contribute", question: "Can we suggest features?", answer: `Yes. Write to us at ${CONTACT.email}. Feedback shapes what we build next.` },
    ]
  }
];

const highlight = (text: string, term: string) => {
  if (!term) return text;
  const regex = new RegExp(`(${term.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")})`, "ig");
  return text.split(regex).map((part, i) =>
    regex.test(part) ? <mark key={i} className="bg-yellow-200 px-0.5 rounded">{part}</mark> : part
  );
};

const FAQPage: React.FC = () => {
  const [query, setQuery] = useState("");
  const [activeSection, setActiveSection] = useState<string>(sections[0].id);

  // the same sunset look as the dashboard and settings; on <body> too, so the top bar follows
  useEffect(() => {
    document.body.classList.add('theme-sunset');
    return () => document.body.classList.remove('theme-sunset');
  }, []);

  const flatIndex = useMemo(() => {
    const map: Record<string, QA & { section: string }> = {};
    sections.forEach(sec => sec.items.forEach(item => { map[item.id] = { ...item, section: sec.id }; }));
    return map;
  }, []);

  const filteredSections = useMemo(() => {
    if (!query.trim()) return sections;
    const q = query.toLowerCase();
    return sections
      .map(sec => ({
        ...sec,
        items: sec.items.filter(i =>
          i.question.toLowerCase().includes(q) ||
          i.answer.toLowerCase().includes(q) ||
          (i.tags || []).some(t => t.toLowerCase().includes(q))
        )
      }))
      .filter(sec => sec.items.length > 0);
  }, [query]);

  return (
    <div className="theme-sunset relative w-full min-h-screen bg-background text-foreground">
      <DashboardBackground />
      <div className="relative z-10 max-w-7xl mx-auto px-4 lg:px-8 py-12">
        <div className="flex flex-col lg:flex-row gap-10">
          {/* Sidebar */}
          <aside className="lg:w-64 flex-shrink-0 lg:sticky lg:top-20 h-fit space-y-4">
            <div>
              <h1 className="text-3xl font-serif font-bold text-foreground mb-2">FAQ</h1>
              <p className="text-sm text-muted-foreground leading-relaxed">Simple answers about your shared space.</p>
            </div>
            <Input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search questions..."
              className="h-11 rounded-full border-white/80 bg-white/80 px-4 text-sm shadow-soft"
            />
            <nav className="space-y-1" aria-label="FAQ Sections">
              {sections.map(sec => (
                <button
                  key={sec.id}
                  onClick={() => {
                    setActiveSection(sec.id);
                    document.getElementById(sec.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className={cn(
                    'w-full text-left px-4 py-2 rounded-full text-sm font-medium transition-colors',
                    activeSection === sec.id ? 'bg-gradient-romantic text-white shadow-soft' : 'hover:bg-white/80 text-muted-foreground hover:text-foreground'
                  )}
                >
                  {sec.title}
                </button>
              ))}
            </nav>
            {query && (
              <p className="text-xs text-muted-foreground pt-2">Showing {filteredSections.reduce((a, s) => a + s.items.length, 0)} matches</p>
            )}
            <div className="pt-4 border-t border-border text-xs text-muted-foreground">
              Last updated: 25 December 2026
            </div>
          </aside>

          {/* Main content */}
          <main className="flex-1 space-y-14">
            {filteredSections.length === 0 && (
              <div className="text-center py-20">
                <p className="text-lg font-medium mb-2">No results found</p>
                <p className="text-sm text-muted-foreground mb-4">Try a different keyword or clear the search.</p>
                <Button variant="outline" size="sm" onClick={() => setQuery("")}>Clear Search</Button>
              </div>
            )}
            {filteredSections.map(section => (
              <section key={section.id} id={section.id} className="scroll-mt-28">
                <h2 className="text-2xl font-semibold mb-6 font-serif flex items-center gap-2">
                  <span className="h-6 w-1 rounded-full bg-primary" /> {section.title}
                </h2>
                <div className="space-y-4">
                  {section.items.map(item => (
                    <Card key={item.id} id={item.id} className="group rounded-3xl border-white/80 bg-card/95 shadow-soft hover:border-primary/40 transition-colors">
                      <CardHeader className="pb-2">
                        <button
                          onClick={() => {
                            const el = document.getElementById(item.id + '-answer');
                            if (el) el.classList.toggle('hidden');
                          }}
                          className="text-left w-full flex items-start justify-between gap-4 focus:outline-none focus:ring-2 focus:ring-primary rounded"
                          aria-expanded="false"
                          aria-controls={item.id + '-answer'}
                        >
                          <span className="font-medium text-base text-foreground leading-snug">
                            {highlight(item.question, query)}
                          </span>
                          <span className="text-primary text-sm opacity-0 group-hover:opacity-100 transition-opacity select-none">Toggle</span>
                        </button>
                      </CardHeader>
                      <CardContent id={item.id + '-answer'} className="text-sm text-muted-foreground leading-relaxed pt-0 hidden">
                        {highlight(item.answer, query)}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </section>
            ))}
            {!query && (
              <div className="pt-8 text-sm text-muted-foreground border-t border-border/60">
                Still stuck? Write to us at <a href={`mailto:${CONTACT.email}`} className="font-medium text-primary underline-offset-2 hover:underline">{CONTACT.email}</a>.
              </div>
            )}
            <p data-credits className="pt-4 text-xs text-muted-foreground">
              Moving faces:{' '}
              <a href="https://googlefonts.github.io/noto-emoji-animation/" target="_blank" rel="noopener noreferrer" className="underline">Noto Emoji Animation</a> by Google,{' '}
              <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" className="underline">CC BY 4.0</a>.
            </p>
          </main>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
};

export default FAQPage;
