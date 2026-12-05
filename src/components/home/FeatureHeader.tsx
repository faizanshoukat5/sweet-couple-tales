import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

/** the dashboard's address: this is the main /dashboard of the app */
export const HOME_PATH = '/dashboard';
export const EXPLORE_PATH = `${HOME_PATH}/explore`;

/**
 * Top of every feature page: a big back target, the page title, and one optional action on the right.
 * "Back" returns to where you came from: the Explore page passes `{ from: 'explore' }` in the link state, so pages
 * opened from there go back to Explore; pages opened from anywhere else (the home screen, a bookmark, a refresh) go Home.
 */
export function FeatureHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  const { state } = useLocation();
  const fromExplore = (state as { from?: string } | null)?.from === 'explore';
  return (
    <header className="mb-6">
      <Link
        to={fromExplore ? EXPLORE_PATH : HOME_PATH}
        className="-ml-2 mb-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-muted-foreground transition hover:bg-white/70 hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {fromExplore ? 'Explore' : 'Home'}
      </Link>
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted-foreground sm:text-base">{subtitle}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </header>
  );
}
