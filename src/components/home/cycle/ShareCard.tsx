import { HeartHandshake } from 'lucide-react';
import { HomeCard } from '../bits';

/** On the tracker and in Settings: a plain reminder that your partner sees everything you log here. */
export function ShareCard({ partnerName }: { partnerName: string }) {
  return (
    <HomeCard data-cycle-share className="p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-accent text-primary"><HeartHandshake className="h-5 w-5" /></span>
        <div className="min-w-0">
          <h2 className="font-serif text-lg font-bold leading-tight text-foreground">{partnerName} sees your whole cycle tracker</h2>
          <p className="text-sm text-muted-foreground">Period dates, history, mood, symptoms and your notes.</p>
        </div>
      </div>
    </HomeCard>
  );
}
