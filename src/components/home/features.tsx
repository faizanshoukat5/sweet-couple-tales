import { Link } from 'react-router-dom';
import { CalendarDays, CalendarHeart, HeartHandshake, Images, Lightbulb, Moon, Smile, Target, Heart, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useHome } from './HomeContext';
import { HOME_PATH } from './FeatureHeader';

export type FeatureKey = 'memories' | 'albums' | 'goals' | 'dates' | 'calendar' | 'ideas' | 'quiz' | 'mood' | 'cycle';

interface Feature {
  key: FeatureKey;
  label: string;
  icon: LucideIcon;
  /** pale background + deep foreground for the icon chip (all drawn from the sunset palette) */
  chip: string;
}

export const featurePath = (key: FeatureKey) => `${HOME_PATH}/${key}`;

export const FEATURES: Feature[] = [
  { key: 'memories', label: 'Memories', icon: Heart, chip: 'bg-rose-100 text-rose-700' },
  { key: 'albums', label: 'Albums', icon: Images, chip: 'bg-orange-100 text-orange-800' },
  { key: 'goals', label: 'Goals', icon: Target, chip: 'bg-amber-100 text-amber-800' },
  { key: 'dates', label: 'Coming up', icon: CalendarHeart, chip: 'bg-pink-100 text-pink-800' },
  { key: 'calendar', label: 'Calendar', icon: CalendarDays, chip: 'bg-rose-100 text-rose-700' },
  { key: 'ideas', label: 'Date ideas', icon: Lightbulb, chip: 'bg-amber-100 text-amber-800' },
  { key: 'quiz', label: 'Love language quiz', icon: HeartHandshake, chip: 'bg-pink-100 text-pink-800' },
  { key: 'mood', label: 'Mood history', icon: Smile, chip: 'bg-orange-100 text-orange-800' },
  { key: 'cycle', label: 'Cycle tracker', icon: Moon, chip: 'bg-rose-100 text-rose-700' },
];

/** a short, live line under each feature's name */
export function useFeatureHints(): Record<FeatureKey, string> {
  const { memories, albums, goals, dates } = useHome();
  const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const done = goals.filter(g => g.completed).length;
  return {
    memories: memories.length ? plural(memories.length, 'memory', 'memories') : 'Save your first one',
    albums: albums.length ? plural(albums.length, 'album') : 'Group your photos',
    goals: goals.length ? `${done} of ${goals.length} done` : 'Your bucket list',
    dates: dates.length ? `Calendar · ${plural(dates.length, 'event')}` : 'Dates and plans',
    calendar: 'Dates month by month',
    ideas: 'Plan something new',
    quiz: 'Learn how you love',
    mood: 'The last 7 days',
    cycle: 'Periods and phases',
  };
}

export function FeatureTile({ feature, hint, className, from }: { feature: Feature; hint: string; className?: string; from?: 'explore' }) {
  const Icon = feature.icon;
  return (
    <Link
      to={featurePath(feature.key)}
      state={from ? { from } : undefined}
      className={cn(
        'group flex min-h-[116px] flex-col justify-between rounded-3xl border border-white/80 bg-card/95 p-4 shadow-soft transition hover:-translate-y-0.5 hover:shadow-romantic active:scale-[0.98] sm:p-5',
        className
      )}
    >
      <span className={cn('grid h-12 w-12 place-items-center rounded-2xl transition-transform group-hover:scale-110', feature.chip)}>
        <Icon className="h-6 w-6" />
      </span>
      <span className="mt-3 block">
        <span className="block font-semibold leading-tight text-foreground">{feature.label}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{hint}</span>
      </span>
    </Link>
  );
}
