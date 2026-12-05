import { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useHome } from '../HomeContext';
import { FeatureHeader } from '../FeatureHeader';
import { HomeCard } from '../bits';

export default function GoalsPage() {
  const { goals, goalsLoading, addGoal, toggleGoal, deleteGoal } = useHome();
  const [text, setText] = useState('');
  const [adding, setAdding] = useState(false);

  const todo = goals.filter(g => !g.completed);
  const done = goals.filter(g => g.completed);
  const pct = goals.length ? Math.round((done.length / goals.length) * 100) : 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = text.trim();
    if (!title || adding) return;
    setAdding(true);
    await addGoal(title);
    setText('');
    setAdding(false);
  };

  // a plain function (not a component) so rows are not remounted every time the input above changes
  const row = ({ id, title, completed }: { id: string; title: string; completed: boolean }) => (
    <li key={id} className="flex items-center gap-1 rounded-2xl bg-background/70 pr-1">
      <button
        type="button"
        onClick={() => toggleGoal(id, !completed)}
        role="checkbox"
        aria-checked={completed}
        aria-label={`${completed ? 'Mark as not done' : 'Mark as done'}: ${title}`}
        className="flex min-h-[56px] flex-1 items-center gap-3.5 rounded-2xl px-3 text-left active:scale-[0.99]"
      >
        <span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 transition', completed ? 'border-primary bg-primary text-primary-foreground' : 'border-primary/40 bg-white')}>
          {completed && <Check className="h-4 w-4" strokeWidth={3} />}
        </span>
        <span className={cn('text-base leading-snug', completed ? 'text-muted-foreground line-through' : 'font-medium text-foreground')}>{title}</span>
      </button>
      <button
        type="button"
        onClick={() => deleteGoal(id)}
        aria-label={`Delete goal: ${title}`}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-accent hover:text-destructive"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  );

  return (
    <>
      <FeatureHeader title="Goals" subtitle="Dreams and bucket-list items to tick off together." />
      <div className="space-y-5 sm:space-y-6">
        {goals.length > 0 && (
          <HomeCard>
            <div className="flex items-end justify-between gap-3">
              <p className="font-serif text-xl font-bold text-foreground">{done.length} of {goals.length} done</p>
              <p className="text-sm font-semibold text-primary">{pct}%</p>
            </div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Goals completed">
              <div className="h-full rounded-full bg-gradient-romantic transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>
          </HomeCard>
        )}

        <HomeCard>
          <form onSubmit={submit} className="flex gap-2">
            <input
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder="Add a goal together"
              aria-label="New goal"
              maxLength={140}
              className="h-12 min-w-0 flex-1 rounded-full border border-border bg-background px-5 text-base focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <button
              type="submit"
              disabled={!text.trim() || adding}
              aria-label="Add goal"
              className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-romantic text-white shadow-soft transition active:scale-95 disabled:opacity-50"
            >
              <Plus className="h-6 w-6" />
            </button>
          </form>
        </HomeCard>

        {goalsLoading ? (
          <p className="py-10 text-center text-muted-foreground" role="status">Loading...</p>
        ) : goals.length === 0 ? (
          <p className="px-4 py-8 text-center text-muted-foreground">No goals yet. What is the first thing you want to do together?</p>
        ) : (
          <>
            {todo.length > 0 && (
              <section aria-label="To do">
                <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">To do</h2>
                <ul className="space-y-2">{todo.map(g => row({ id: g.id, title: g.title, completed: false }))}</ul>
              </section>
            )}
            {done.length > 0 && (
              <section aria-label="Done">
                <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">Done</h2>
                <ul className="space-y-2">{done.map(g => row({ id: g.id, title: g.title, completed: true }))}</ul>
              </section>
            )}
          </>
        )}
      </div>
    </>
  );
}
