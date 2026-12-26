import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { KeyRound, Loader2 } from 'lucide-react';
import DashboardBackground from '@/components/DashboardBackground';
import { NewPasswordFields } from '@/components/NewPasswordFields';
import { HomeCard } from '@/components/home/bits';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { newPasswordProblem } from '@/lib/password';
import { endPasswordReset, resetLinkExpired, resettingPassword } from '@/lib/recovery';

function Frame({ title, hint, children }: { title: string; hint: string; children?: ReactNode }) {
  return (
    <div data-reset-page className="theme-sunset relative min-h-[calc(100dvh-4rem)] bg-background text-foreground">
      <DashboardBackground />
      <main className="relative z-10 mx-auto w-full max-w-md px-4 py-8 sm:py-14">
        <HomeCard className="space-y-4 p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent text-primary"><KeyRound className="h-5 w-5" /></span>
            <div className="min-w-0">
              <h1 className="font-serif text-2xl font-bold leading-tight">{title}</h1>
              <p className="text-sm text-muted-foreground">{hint}</p>
            </div>
          </div>
          {children}
        </HomeCard>
      </main>
    </div>
  );
}

/** Where the "Forgot password?" email leads: type the new password. */
export default function ResetPassword() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    document.body.classList.add('theme-sunset');
    return () => document.body.classList.remove('theme-sunset');
  }, []);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const wrong = newPasswordProblem(password, again);
    setProblem(wrong);
    if (wrong) return;
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (error) { setProblem(error.message); return; }
    setDone(true);
    endPasswordReset();
    toast({ title: 'Password saved', description: 'Use it the next time you sign in.' });
    navigate('/dashboard', { replace: true });
  };

  if (loading || done) return <Frame title="One moment" hint="Checking your link..." />;

  if (!user) {
    return (
      <Frame title="This link does not work" hint={resetLinkExpired ? 'It was already used, or it is too old.' : 'Open the link from your newest reset email.'}>
        <p className="text-sm text-muted-foreground">On the sign-in page, type your email and press "Forgot password?" to get a new one.</p>
        <Button variant="romantic" className="h-12 w-full rounded-full hover:scale-100" onClick={() => { endPasswordReset(); navigate('/auth'); }}>Go to sign in</Button>
      </Frame>
    );
  }

  // signed in but not from a reset email: changing it then needs the current password, which Settings asks for
  // (while saving, the note that a reset is on has already been cleared: stay here until the answer is back)
  if (!resettingPassword() && !saving) return <Navigate to="/settings" replace />;

  return (
    <Frame title="Choose a new password" hint={user.email ?? ''}>
      <form className="space-y-4" onSubmit={e => void save(e)} noValidate>
        <NewPasswordFields password={password} again={again} onPassword={setPassword} onAgain={setAgain} />
        {problem && <p role="alert" data-password-problem className="text-sm font-medium text-destructive">{problem}</p>}
        <Button type="submit" variant="romantic" disabled={saving} className="h-12 w-full rounded-full text-base hover:scale-100">
          {saving ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving...</> : 'Save new password'}
        </Button>
        {/* the email link has already signed them in: they are free to carry on with the old one */}
        <Button
          type="button"
          variant="ghost"
          disabled={saving}
          className="h-11 w-full rounded-full text-muted-foreground"
          onClick={() => { endPasswordReset(); navigate('/dashboard', { replace: true }); }}
        >
          Keep my current password
        </Button>
      </form>
    </Frame>
  );
}
