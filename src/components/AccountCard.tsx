import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Loader2, Trash2 } from 'lucide-react';
import { NewPasswordFields } from '@/components/NewPasswordFields';
import { HomeCard } from '@/components/home/bits';
import { ResponsiveSheet } from '@/components/home/ResponsiveSheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { inGroups, listAllFiles, OWN_BUCKETS } from '@/lib/account';
import { hasPassword, newPasswordProblem } from '@/lib/password';

const CONFIRM_WORD = 'DELETE';
const fieldClass = 'h-12 rounded-xl text-base';

/** a fresh sign-in proves it is really you; null when the password is right */
async function checkPassword(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return error ? 'Your current password is not right.' : null;
}

function ChangePassword({ email, needsCurrent, onDone }: { email: string; needsCurrent: boolean; onDone: () => void }) {
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    let wrong = needsCurrent && !current ? 'Type your current password.' : newPasswordProblem(password, again);
    setProblem(wrong);
    if (wrong) return;
    setBusy(true);
    wrong = needsCurrent ? await checkPassword(email, current) : null;
    if (!wrong) wrong = (await supabase.auth.updateUser({ password })).error?.message ?? null;
    setBusy(false);
    setProblem(wrong);
    if (wrong) return;
    toast({ title: 'Password changed' });
    onDone();
  };

  return (
    <form className="space-y-4 pb-4" onSubmit={e => void save(e)} noValidate>
      {needsCurrent && (
        <div className="space-y-1.5">
          <Label htmlFor="current-password">Current password</Label>
          <Input id="current-password" type="password" autoComplete="current-password" value={current} onChange={e => setCurrent(e.target.value)} className={fieldClass} />
        </div>
      )}
      <NewPasswordFields password={password} again={again} onPassword={setPassword} onAgain={setAgain} />
      {problem && <p role="alert" data-password-problem className="text-sm font-medium text-destructive">{problem}</p>}
      <Button type="submit" variant="romantic" disabled={busy} className="h-12 w-full rounded-full text-base hover:scale-100">
        {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving...</> : 'Save new password'}
      </Button>
    </form>
  );
}

/** removes every file in your own folders (the database cannot do this part) */
async function removeOwnFiles(userId: string) {
  for (const bucket of OWN_BUCKETS) {
    const files = await listAllFiles(async (folder, offset, limit) => {
      const { data, error } = await supabase.storage.from(bucket).list(folder, { limit, offset });
      if (error) throw new Error(error.message);
      return data ?? [];
    }, userId);
    for (const group of inGroups(files, 100)) {
      const { error } = await supabase.storage.from(bucket).remove(group);
      if (error) throw new Error(error.message);
    }
  }
}

function DeleteAccount({ userId, email, needsPassword, partnerName }: { userId: string; email: string; needsPassword: boolean; partnerName: string }) {
  const [password, setPassword] = useState('');
  const [word, setWord] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const partner = partnerName.trim() || 'your partner';
  const ready = word.trim().toUpperCase() === CONFIRM_WORD && (!needsPassword || !!password);

  const remove = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      if (needsPassword) {
        const wrong = await checkPassword(email, password);
        if (wrong) throw new Error(wrong);
      }
      // make sure the account can be deleted before any file is removed
      const check = await supabase.rpc('delete_my_account', { p_confirm: false });
      if (check.error || check.data !== 'ready') throw new Error('Deleting accounts is not available right now. Nothing was removed.');
      await removeOwnFiles(userId);
      const { error } = await supabase.rpc('delete_my_account', { p_confirm: true });
      if (error) throw new Error(`Your account could not be deleted: ${error.message}. Please try again.`);
      await supabase.auth.signOut({ scope: 'local' }).catch(() => { /* the account is already gone */ });
      try { Object.keys(localStorage).filter(k => k.includes(userId)).forEach(k => localStorage.removeItem(k)); } catch { /* nothing to tidy */ }
      window.location.assign('/');
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  return (
    <form className="space-y-4 pb-4" onSubmit={e => void remove(e)} noValidate>
      <div className="space-y-2 rounded-2xl bg-destructive/10 p-4 text-sm text-foreground">
        <p className="font-bold text-destructive">This cannot be undone.</p>
        <p>Deleted: your memories, photos, albums, moods, goals, dates and cycle records.</p>
        <p>Deleted for both of you: your chat with {partner} and the love notes between you.</p>
        <p>Kept: {partner}'s own account, memories and albums.</p>
      </div>
      <p className="text-sm text-muted-foreground">
        Want to keep your memories? <Link to="/dashboard/memories?book=1" className="font-semibold text-primary underline underline-offset-4">Make your memory book first</Link>.
      </p>
      {needsPassword && (
        <div className="space-y-1.5">
          <Label htmlFor="delete-password">Your password</Label>
          <Input id="delete-password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} className={fieldClass} />
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="delete-word">Type {CONFIRM_WORD} to confirm</Label>
        <Input id="delete-word" value={word} onChange={e => setWord(e.target.value)} autoComplete="off" autoCapitalize="characters" className={fieldClass} />
      </div>
      {problem && <p role="alert" data-delete-problem className="text-sm font-medium text-destructive">{problem}</p>}
      <Button type="submit" variant="destructive" data-delete-forever disabled={!ready || busy} className="h-12 w-full rounded-full text-base">
        {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Deleting...</> : 'Delete my account forever'}
      </Button>
    </form>
  );
}

/** The "Account" card in Settings: change the password, or delete the account. */
export function AccountCard({ partnerName }: { partnerName: string }) {
  const { user } = useAuth();
  const [open, setOpen] = useState<'password' | 'delete' | null>(null);
  // delete only shows once the database says it can do it
  const [canDelete, setCanDelete] = useState(false);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void supabase.rpc('delete_my_account', { p_confirm: false }).then(({ data, error }) => { if (!cancelled) setCanDelete(!error && data === 'ready'); });
    return () => { cancelled = true; };
  }, [userId]);

  if (!user?.email) return null;
  const password = hasPassword(user.app_metadata);

  return (
    <HomeCard data-account-card className="col-span-2 flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center sm:gap-4 sm:p-5">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent text-primary sm:h-10 sm:w-10 sm:rounded-2xl"><KeyRound className="h-4 w-4 sm:h-5 sm:w-5" /></span>
        <div className="min-w-0">
          <h2 className="font-serif text-base font-bold leading-tight text-foreground md:text-lg">Your account</h2>
          <p className="text-xs leading-snug text-muted-foreground sm:text-sm">{password ? 'Change your password, or delete your account.' : 'Set a password, or delete your account.'}</p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button type="button" variant="outline" data-change-password onClick={() => setOpen('password')} className="h-10 flex-1 rounded-full bg-white/80 px-4 sm:flex-none">
          {password ? 'Change password' : 'Set a password'}
        </Button>
        {canDelete && (
          <Button type="button" variant="ghost" data-delete-account onClick={() => setOpen('delete')} className="h-10 flex-1 rounded-full px-4 text-destructive hover:bg-destructive/10 hover:text-destructive sm:flex-none">
            <Trash2 className="h-4 w-4" /> Delete account
          </Button>
        )}
      </div>

      <ResponsiveSheet open={open === 'password'} onOpenChange={o => setOpen(o ? 'password' : null)} title={password ? 'Change password' : 'Set a password'} description={user.email}>
        <ChangePassword email={user.email} needsCurrent={password} onDone={() => setOpen(null)} />
      </ResponsiveSheet>
      <ResponsiveSheet open={open === 'delete'} onOpenChange={o => setOpen(o ? 'delete' : null)} title="Delete your account?" description={user.email}>
        <DeleteAccount userId={user.id} email={user.email} needsPassword={password} partnerName={partnerName} />
      </ResponsiveSheet>
    </HomeCard>
  );
}
