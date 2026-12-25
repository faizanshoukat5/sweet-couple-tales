import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, type LucideIcon } from 'lucide-react';
import DashboardBackground from '@/components/DashboardBackground';
import SiteFooter from '@/components/SiteFooter';
import { HomeCard } from '@/components/home/bits';

/** The frame shared by the privacy policy and the terms of use. */
export default function LegalPage({ name, title, intro, icon: Icon, children }: {
  /** marks the page in the HTML: data-<name>-page */
  name: string;
  title: string;
  intro: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  useEffect(() => {
    document.title = `${title} | CoupleConnect`;
    document.body.classList.add('theme-sunset');
    window.scrollTo(0, 0);
    return () => document.body.classList.remove('theme-sunset');
  }, [title]);

  return (
    <div {...{ [`data-${name}-page`]: true }} className="theme-sunset relative min-h-screen bg-background text-foreground">
      <DashboardBackground />
      <main className="relative z-10 mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
        <HomeCard className="space-y-7 p-5 sm:p-8">
          <header className="space-y-2">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-accent text-primary"><Icon className="h-5 w-5" /></span>
            <h1 className="font-serif text-3xl font-bold">{title}</h1>
            <p className="text-sm text-muted-foreground">{intro}</p>
          </header>

          {children}

          <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
            <ArrowLeft className="h-4 w-4" /> Back to Home
          </Link>
        </HomeCard>
      </main>
      <SiteFooter />
    </div>
  );
}

export const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-2">
    <h2 className="font-serif text-xl font-bold leading-snug">{title}</h2>
    <div className="space-y-2 text-[15px] leading-relaxed text-muted-foreground [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-foreground">
      {children}
    </div>
  </section>
);
