import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Heart, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import DashboardBackground from '@/components/DashboardBackground';
import InviteShare from '@/components/InviteShare';
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { forgetInvite, inviteLink, invitePath, isInviteCode, rememberInvite } from '@/lib/pendingInvite';
import faces from '@/assets/couple/faces.webp';

type Info = { name: string; state: string };

/** /invite/<code>: what your partner sees when they open your link. */
const Invite = () => {
  const { code = '' } = useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  // null while asking, 'failed' when the question could not be asked (offline): the link is not called broken for that
  const [info, setInfo] = useState<Info | 'failed' | null>(null);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    document.body.classList.add('theme-sunset');
    return () => document.body.classList.remove('theme-sunset');
  }, []);

  const userId = user?.id;
  const check = useCallback(async () => {
    setInfo(null);
    if (!isInviteCode(code)) {
      setInfo({ name: '', state: 'unknown' });
      return;
    }
    const { data, error } = await supabase.rpc('partner_invite_info', { invite_code: code });
    if (error || !data?.[0]) {
      console.error('Error checking the invite:', error);
      setInfo('failed');
      return;
    }
    const { inviter_name, state } = data[0];
    // a good link is kept while they sign up; a dead one is dropped so the app stops coming back to it
    if (state === 'ok') rememberInvite(code);
    else forgetInvite();
    setInfo({ name: inviter_name, state });
  }, [code]);

  useEffect(() => {
    if (!loading) check();
  }, [check, loading, userId]);

  const connect = async () => {
    setConnecting(true);
    const { error } = await supabase.rpc('accept_partner_invite', { invite_code: code });
    if (error) {
      setConnecting(false);
      toast({ title: 'Could not connect', description: error.message, variant: 'destructive' });
      check();
      return;
    }
    forgetInvite();
    // a full load, so every part of the app looks the new partner up again
    window.location.assign('/dashboard');
  };

  const withGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + invitePath(code) },
    });
    if (error) toast({ title: 'Google sign-in failed', description: error.message, variant: 'destructive' });
  };

  const leave = (to: string) => () => {
    forgetInvite();
    navigate(to);
  };

  const title = (text: string) => <h1 className="font-serif text-2xl font-bold text-foreground sm:text-3xl">{text}</h1>;
  const note = (text: string) => <p className="text-muted-foreground">{text}</p>;
  const wide = 'h-11 w-full rounded-full';
  const primary = `${wide} bg-gradient-romantic text-white`;
  const secondary = `${wide} bg-white/80`;

  const body = () => {
    if (info === null) return <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" aria-label="Loading" />;
    if (info === 'failed') {
      return (
        <>
          {title('Could not check the link')}
          {note('Check your internet and try again.')}
          <Button className={primary} onClick={check}>Try again</Button>
        </>
      );
    }
    const { name, state } = info;

    if (state === 'ok' && !user) {
      return (
        <>
          {title(`${name} invited you`)}
          {note('Sign up and the two of you are connected: your own private chat, memories and albums.')}
          <Button className={primary} onClick={withGoogle}>Continue with Google</Button>
          <Button variant="outline" className={secondary} onClick={() => navigate('/auth', { state: { tab: 'signup' } })}>Sign up with email</Button>
          <button type="button" className="text-sm font-medium text-primary underline-offset-2 hover:underline" onClick={() => navigate('/auth')}>
            I already have an account
          </button>
          <p className="text-xs text-muted-foreground">
            By signing up you agree to our <a className="text-primary hover:underline" href="/terms" target="_blank" rel="noopener">Terms</a> and <a className="text-primary hover:underline" href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>.
          </p>
        </>
      );
    }
    if (state === 'ok') {
      return (
        <>
          {title(`Connect with ${name}?`)}
          {note('You will be able to chat and see each other’s memories, albums, moods and cycle tracker.')}
          <Button className={primary} onClick={connect} disabled={connecting} data-invite-connect>
            {connecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Heart className="mr-2 h-4 w-4" /> Connect with {name}</>}
          </Button>
          <Button variant="outline" className={secondary} onClick={leave('/dashboard')}>Not now</Button>
          <p className="text-xs text-muted-foreground">
            Signed in as {user?.email}.{' '}
            <button type="button" className="font-medium text-primary underline-offset-2 hover:underline" onClick={() => { void supabase.auth.signOut({ scope: 'local' }); }}>
              Use another account
            </button>
          </p>
        </>
      );
    }
    if (state === 'own') {
      return (
        <>
          {title('This is your own link')}
          {note('Send it to your partner. When they open it, you two are connected.')}
          <InviteShare link={inviteLink(window.location.origin, code)} />
          <Button variant="outline" className={secondary} onClick={leave('/dashboard')}>Go to my dashboard</Button>
        </>
      );
    }

    const [heading, text, button, to] = (
      {
        together: ['You’re already connected', `You and ${name} are partners here.`, 'Open my dashboard', '/dashboard'],
        used: ['This link was already used', 'Ask your partner to send you a new one.', 'Go to the home page', '/'],
        expired: ['This link has expired', 'Ask your partner to send you a new one.', 'Go to the home page', '/'],
        inviter_connected: [`${name} is already connected`, 'This link can’t be used any more.', 'Go to the home page', '/'],
        you_connected: ['You already have a partner', 'Disconnect in Settings first, then open this link again.', 'Open Settings', '/settings'],
      } as Record<string, [string, string, string, string]>
    )[state] ?? ['This link doesn’t work', 'Ask your partner to send it again.', 'Go to the home page', '/'];

    return (
      <>
        {title(heading)}
        {note(text)}
        <Button className={primary} onClick={leave(to)}>{button}</Button>
      </>
    );
  };

  return (
    <div data-invite-page className="theme-sunset relative flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
      <DashboardBackground />
      <Card className="relative z-10 w-full max-w-md border-border/50 bg-card/95 shadow-romantic backdrop-blur-sm">
        <CardContent className="space-y-4 p-6 text-center sm:p-8">
          <img src={faces} alt="" className="mx-auto h-24 w-auto" />
          {body()}
        </CardContent>
      </Card>
    </div>
  );
};

export default Invite;
