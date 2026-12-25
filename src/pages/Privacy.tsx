import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import DashboardBackground from '@/components/DashboardBackground';
import { HomeCard } from '@/components/home/bits';
import { CONTACT } from '@/lib/siteContact';

/*
 * The public privacy policy (Google sign-in asks for its address). Every statement here describes how the app really
 * works: when the app changes what it keeps or who can see it, change this page too.
 */

const UPDATED = '25 December 2026';
// the placeholder address must never be offered as a way to reach anyone
const EMAIL = CONTACT.email.endsWith('@example.com') ? null : CONTACT.email;

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-2">
    <h2 className="font-serif text-xl font-bold leading-snug">{title}</h2>
    <div className="space-y-2 text-[15px] leading-relaxed text-muted-foreground [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-foreground">
      {children}
    </div>
  </section>
);

export default function Privacy() {
  useEffect(() => {
    document.title = 'Privacy Policy | CoupleConnect';
    document.body.classList.add('theme-sunset');
    window.scrollTo(0, 0);
    return () => document.body.classList.remove('theme-sunset');
  }, []);

  return (
    <div data-privacy-page className="theme-sunset relative min-h-screen bg-background text-foreground">
      <DashboardBackground />
      <main className="relative z-10 mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
        <HomeCard className="space-y-7 p-5 sm:p-8">
          <header className="space-y-2">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-accent text-primary"><ShieldCheck className="h-5 w-5" /></span>
            <h1 className="font-serif text-3xl font-bold">Privacy Policy</h1>
            <p className="text-sm text-muted-foreground">
              CoupleConnect is a private journal for two people, at coupleconnect.tech. Last updated {UPDATED}.
            </p>
          </header>

          <Section title="What we keep">
            <ul className="space-y-1">
              <li><strong>Your account:</strong> your email address and name. Passwords are handled by our sign-in provider and are never readable by us.</li>
              <li><strong>Your profile:</strong> display name, picture or emoji, and gender.</li>
              <li><strong>What you add:</strong> memories, photos, albums, chat messages, voice messages and attachments, love notes, moods, goals, important dates, date ideas and quiz answers.</li>
              <li><strong>Health details, if you use the cycle tracker:</strong> period dates, daily check-ins, symptoms, moods and notes.</li>
              <li><strong>To make the app work:</strong> your link to your partner, whether you are online, and, if you turn notifications on, your browser's notification address.</li>
            </ul>
          </Section>

          <Section title="If you sign in with Google">
            <p>
              We receive your <strong>name, email address and profile picture</strong> from Google, and use them only to create your account and sign you in.
              We do not ask for your contacts, email, files or calendar. We do not sell this information or use it for advertising.
            </p>
          </Section>

          <Section title="What your partner can see">
            <p>Once you link with a partner, only that person can see what you share:</p>
            <ul className="space-y-1">
              <li>Your chat, love notes and albums.</li>
              <li>Your memories. They are shared unless you switch sharing off for a memory.</li>
              <li><strong>Your whole cycle tracker</strong>, including daily check-ins, symptoms and notes.</li>
              <li>Other things the app shows as shared between you, such as moods and quiz results.</li>
            </ul>
          </Section>

          <Section title="Where it is stored">
            <ul className="space-y-1">
              <li><strong>Supabase</strong> holds the database, your files and sign-in.</li>
              <li><strong>Vercel</strong> hosts the website and keeps ordinary server logs.</li>
              <li><strong>Resend</strong> delivers sign-up and password emails, so it receives your email address.</li>
              <li><strong>Google Fonts</strong> supplies the lettering, so Google receives your IP address when a page loads.</li>
              <li>Notifications are delivered through your browser maker's notification service.</li>
            </ul>
            <p>We use no advertising or analytics trackers. Your browser stores your sign-in and a few settings so you stay signed in.</p>
          </Section>

          <Section title="How it is protected">
            <p>
              Connections are encrypted, and database rules limit your content to you and your partner. It is <strong>not end-to-end encrypted</strong>:
              the person who runs CoupleConnect, and our providers, could technically access stored data. We do not sell it.
            </p>
          </Section>

          <Section title="Your choices">
            <ul className="space-y-1">
              <li>Change your profile, or unlink from your partner, at any time.</li>
              <li>
                <strong>Delete your account</strong> in Settings. This removes your account and your data, including the chat between you and your
                partner. Your partner's own memories stay theirs. Copies in provider backups can remain for a while.
              </li>
            </ul>
          </Section>

          <Section title="Children">
            <p>CoupleConnect is not meant for children under 13.</p>
          </Section>

          <Section title="Changes and contact">
            <p>If this policy changes, this page and the date above will change too.</p>
            <p>
              Questions or requests:{' '}
              {EMAIL ? (
                <a className="font-medium text-primary hover:underline" href={`mailto:${EMAIL}`}>{EMAIL}</a>
              ) : (
                'write to the support email shown on the Google sign-in screen.'
              )}
            </p>
          </Section>

          <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
            <ArrowLeft className="h-4 w-4" /> Back to Home
          </Link>
        </HomeCard>
      </main>
    </div>
  );
}
