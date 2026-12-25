import { useState, useEffect, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { ArrowLeft, Bell, BellOff, CalendarIcon, Check, Heart, LogOut, User, type LucideIcon } from 'lucide-react';
import { differenceInCalendarDays, format } from 'date-fns';
import { toast } from '@/hooks/use-toast';
import SelectPartner from '@/components/SelectPartner';
import { GenderPicker } from '@/components/GenderPicker';
import { useCycleProfile } from '@/components/home/cycle/cycleProfile';
import type { Gender } from '@/lib/cycleRole';
import { AvatarUpload } from '@/components/AvatarUpload';
import DashboardBackground from '@/components/DashboardBackground';
import { HomeCard } from '@/components/home/bits';
import { useNotifyControls } from '@/hooks/useNotifyControls';
import { AccountCard } from '@/components/AccountCard';
import { DisconnectPartner } from '@/components/DisconnectPartner';
import { ShareCard } from '@/components/home/cycle/ShareCard';

/** One block of the page: an icon, a title, a line of help, then the fields. */
function Section({ icon: Icon, title, hint, children, className, ...rest }: { icon: LucideIcon; title: string; hint: ReactNode; children: ReactNode; className?: string } & Record<string, unknown>) {
  return (
    // phone: the two cards share a row, so each is a narrow column (about 140px): small icon, tighter padding, header text may wrap
    <HomeCard className={cn('flex min-w-0 flex-col gap-3 p-3 sm:gap-4 sm:p-5', className)} {...rest}>
      <div className="flex items-start gap-2 sm:items-center sm:gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-accent text-primary sm:h-10 sm:w-10 sm:rounded-2xl"><Icon className="h-4 w-4 sm:h-5 sm:w-5" /></span>
        <div className="min-w-0">
          <h2 className="font-serif text-base font-bold leading-tight text-foreground sm:text-lg">{title}</h2>
          <p className="text-[11px] leading-snug text-muted-foreground sm:text-sm sm:leading-5">{hint}</p>
        </div>
      </div>
      {children}
    </HomeCard>
  );
}

// 40px tall on a phone (narrow card), 48px from tablet width up; a placeholder that is too long for the narrow field ends in "..." instead of being cut
const fieldClass = 'h-10 min-w-0 rounded-xl bg-white/80 px-3 text-base max-sm:text-ellipsis max-sm:placeholder:text-[13px] sm:h-12';
const labelClass = 'text-sm font-semibold text-foreground';

/**
 * "When did your story begin?" shown ONCE, as its own card after the "About you" and "Your partner" cards (it belongs to
 * both of you). On a wide screen the date picker sits in the right-hand column, lined up with the partner card above
 * and the Save / Cancel buttons below. The days together are counted live.
 */
function StoryCard({ value, onChange }: { value: Date | null; onChange: (d: Date | null) => void }) {
  const days = value ? differenceInCalendarDays(new Date(), value) : null;
  return (
    <HomeCard data-story-field className="col-span-2 flex flex-col gap-2 p-4 sm:p-5 md:grid md:grid-cols-2 md:items-center md:gap-4">
      <div className="flex items-center gap-3">
        <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-2xl bg-accent text-primary md:grid"><CalendarIcon className="h-5 w-5" /></span>
        <div className="min-w-0">
          <h2 id="story-title" className="font-serif text-base font-bold leading-tight text-foreground md:text-lg">When did your story begin?</h2>
          <p className="hidden text-sm text-muted-foreground md:block">Your anniversary powers the day counters</p>
        </div>
      </div>
      <div className="space-y-1.5">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              aria-labelledby="story-title"
              className={cn('h-12 w-full justify-start rounded-xl bg-white/80 text-left text-base font-normal', !value && 'text-muted-foreground')}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {value ? format(value, 'PPP') : 'Select your anniversary'}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0">
            <Calendar mode="single" selected={value || undefined} onSelect={d => onChange(d || null)} initialFocus />
          </PopoverContent>
        </Popover>
        {days !== null && (
          <p data-days-together className="flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Heart className="h-3.5 w-3.5 fill-current" />
            {days > 0 ? `${days.toLocaleString()} ${days === 1 ? 'day' : 'days'} together` : days === 0 ? 'Today is the day it all began' : `${(-days).toLocaleString()} ${days === -1 ? 'day' : 'days'} to go`}
          </p>
        )}
      </div>
    </HomeCard>
  );
}

/**
 * Notifications for this device: what the browser allows right now, the switch, and a test button.
 * (The first ask is the card that slides up on the dashboard; this is where you come back to change your mind.)
 */
function NotificationsCard() {
  const { state, on, busy, enable, disable, test } = useNotifyControls();
  const line = on
    ? 'On: reminders for your events, and a ping when your partner writes.'
    : state === 'granted' ? 'Turned off on this device.'
    : state === 'denied' ? 'Blocked by your browser. Allow notifications for this site in the browser settings, then come back.'
    : state === 'insecure' ? 'Needs the secure address (https). Open the app from its normal link, not the network address.'
    : state === 'needs-install' ? 'On iPhone: tap Share, then Add to Home Screen, open the app from there and turn this on.'
    : state === 'unsupported' ? 'This browser cannot show notifications.'
    : 'Get reminders for your events and a ping when your partner writes.';
  const canTurnOn = state === 'default' || (state === 'granted' && !on);
  return (
    <HomeCard data-notify-card data-notify-state={on ? 'on' : state} className="col-span-2 flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center sm:gap-4 sm:p-5">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent text-primary sm:h-10 sm:w-10 sm:rounded-2xl">{on ? <Bell className="h-4 w-4 sm:h-5 sm:w-5" /> : <BellOff className="h-4 w-4 sm:h-5 sm:w-5" />}</span>
        <div className="min-w-0">
          <h2 className="font-serif text-base font-bold leading-tight text-foreground md:text-lg">Notifications</h2>
          <p data-notify-line className="text-xs leading-snug text-muted-foreground sm:text-sm">{line}</p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        {on && <Button type="button" variant="outline" data-notify-test disabled={busy} onClick={test} className="h-10 flex-1 rounded-full bg-white/80 px-4 sm:flex-none">Send a test</Button>}
        {on && <Button type="button" variant="outline" data-notify-off disabled={busy} onClick={disable} className="h-10 flex-1 rounded-full bg-white/80 px-4 sm:flex-none">Turn off</Button>}
        {canTurnOn && <Button type="button" data-notify-on disabled={busy} onClick={enable} className="h-10 flex-1 rounded-full bg-gradient-romantic px-5 text-white sm:flex-none">Turn on</Button>}
      </div>
    </HomeCard>
  );
}

/**
 * Profile settings. Everything fits on one screen, phone included: the two groups (you / your partner) sit side
 * by side on every screen size (on a phone as two narrow cards, their fields stacked), the story date card runs the
 * full width below them, then Cancel / Save.
 */
const Settings = () => {
  const { user, signOut } = useAuth();
  const [profileData, setProfileData] = useState<{ display_name: string; partner_name: string; relationship_start_date: Date | null; avatar_url: string }>({
    display_name: '',
    partner_name: '',
    relationship_start_date: null,
    avatar_url: '',
  });
  const [partnerId, setPartnerId] = useState('');
  const [loading, setLoading] = useState(false);
  const me = useCycleProfile();
  // your pick here, saved with the Save button like everything else on the page
  const [genderPick, setGenderPick] = useState<Gender | null>(null);
  const gender = genderPick ?? me.gender;
  // only shown next to the photo (picked in "Edit my profile"); never written back from here
  const [avatarEmoji, setAvatarEmoji] = useState<string | null>(null);

  // the page uses the same sunset look as the dashboard; popovers and toasts render on <body>, so the theme goes there too
  useEffect(() => {
    document.body.classList.add('theme-sunset');
    return () => document.body.classList.remove('theme-sunset');
  }, []);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();
      if (data) {
        setProfileData({
          display_name: data.display_name || '',
          partner_name: data.partner_name || '',
          relationship_start_date: data.relationship_start_date ? new Date(data.relationship_start_date) : null,
          avatar_url: data.avatar_url || '',
        });
        setAvatarEmoji(data.avatar_emoji || null);
      }
      const { data: coupleData } = await supabase
        .from('couples')
        .select('*')
        .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
        .eq('status', 'accepted')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (coupleData) {
        const otherId = coupleData.user1_id === user.id ? coupleData.user2_id : coupleData.user1_id;
        setPartnerId(otherId);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const navigate = useNavigate();
  const handleSave = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const updateData = {
        user_id: user.id,
        display_name: profileData.display_name,
        partner_name: profileData.partner_name,
        relationship_start_date: profileData.relationship_start_date
          ? format(profileData.relationship_start_date, 'yyyy-MM-dd')
          : null,
        avatar_url: profileData.avatar_url,
      };
      const { error } = await supabase
        .from('profiles')
        .upsert(updateData, {
          onConflict: 'user_id'
        });
      if (error) throw error;
      if (genderPick && !(await me.save({ gender: genderPick }))) throw new Error('Could not save your gender. Please try again.');
      toast({
        title: "Profile Updated",
        description: "Your profile has been saved successfully!",
      });
      // Navigate to dashboard after successful save
      setTimeout(() => {
        navigate('/dashboard');
      }, 800);
    } catch (error) {
      toast({
        title: "Error",
        description: error?.message || (typeof error === 'string' ? error : JSON.stringify(error)),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const shownName = profileData.display_name || user?.email?.split('@')[0] || 'You';

  return (
    // the site's top bar (4rem at most) sits above this page, so "full height" is the window minus the bar: no pointless scroll
    <div data-settings-page className="theme-sunset relative min-h-[calc(100dvh-4rem)] bg-background text-foreground">
      <DashboardBackground />
      <main className="relative z-10 mx-auto w-full max-w-4xl px-4 pb-6 pt-3 sm:px-6 sm:pt-5 sm:pb-8">
        {/* Back always goes to the dashboard */}
        <div className="mb-2 flex items-center gap-3 sm:mb-3">
          <button
            type="button"
            data-settings-back
            onClick={() => navigate('/dashboard')}
            aria-label="Back to the dashboard"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/80 bg-white/80 text-foreground shadow-soft transition hover:bg-white active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="font-serif text-2xl font-bold leading-tight text-foreground sm:text-3xl">Profile settings</h1>
            <p className="truncate text-xs text-muted-foreground sm:text-sm">{user?.email ?? 'Your name, photo and partner'}</p>
          </div>
          <button
            type="button"
            data-settings-signout
            onClick={() => { void signOut(); }}
            aria-label="Sign out"
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm font-semibold text-muted-foreground transition hover:bg-white/80 hover:text-foreground active:scale-95"
          >
            <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>

        {/* Enter / the invite button must not submit the page: saving is the Save button's job.
            Two columns at every width; the story card and the buttons span both. */}
        <form className="grid grid-cols-2 items-stretch gap-2.5 sm:gap-4" onSubmit={e => e.preventDefault()}>
          <Section icon={User} title="About you" hint="Your photo and name" id="settings-pane-you">
            <AvatarUpload
              value={profileData.avatar_url}
              emoji={avatarEmoji}
              name={shownName}
              onChange={url => setProfileData(prev => ({ ...prev, avatar_url: url }))}
              stackOnPhone
            />
            <div className="space-y-1.5">
              <Label htmlFor="display_name" className={labelClass}>Your name</Label>
              <Input
                id="display_name"
                value={profileData.display_name}
                onChange={(e) => setProfileData(prev => ({ ...prev, display_name: e.target.value }))}
                placeholder="Enter your name"
                className={fieldClass}
              />
            </div>
            {me.supported && (
              <div className="space-y-1.5" data-settings-gender>
                <span className={labelClass}>Your gender</span>
                <GenderPicker value={gender} onChange={setGenderPick} />
              </div>
            )}
          </Section>

          <Section
            icon={Heart}
            title="Your partner"
            hint={partnerId ? <span className="inline-flex items-center gap-1 font-semibold text-primary"><Check className="h-3.5 w-3.5" /> You are connected</span> : 'Invite them and choose what you call them'}
            id="settings-pane-partner"
          >
            <div className="space-y-1.5">
              <Label htmlFor="partner_id" className={labelClass}>{partnerId ? 'Connect someone else' : 'Invite your partner'}</Label>
              <SelectPartner key={partnerId || 'none'} onSelect={setPartnerId} compact />
            </div>
            {partnerId && user && (
              <DisconnectPartner userId={user.id} partnerId={partnerId} partnerName={profileData.partner_name} onDone={() => setPartnerId('')} />
            )}
            <div className="space-y-1.5">
              <Label htmlFor="partner_name" className={labelClass}>Partner's name</Label>
              <Input
                id="partner_name"
                value={profileData.partner_name}
                onChange={(e) => setProfileData(prev => ({ ...prev, partner_name: e.target.value }))}
                placeholder="Enter your partner's name"
                className={fieldClass}
              />
            </div>
          </Section>

          {/* the one story-date card, after both cards */}
          <StoryCard value={profileData.relationship_start_date} onChange={d => setProfileData(prev => ({ ...prev, relationship_start_date: d }))} />

          {/* the same reminder as on the cycle tracker */}
          {me.supported && me.gender !== 'male' && partnerId && (
            <div className="col-span-2" data-settings-share>
              <ShareCard partnerName={profileData.partner_name.trim().split(/\s+/)[0] || 'Your partner'} />
            </div>
          )}

          <NotificationsCard />

          <AccountCard partnerName={profileData.partner_name} />

          {/* Save / Cancel close the page (no floating bar). On a wide screen they stay inside the right-hand column, no wider than the partner card above. */}
          <div data-settings-actions className="col-span-2 grid grid-cols-2 gap-3 md:col-span-1 md:col-start-2">
            <Button type="button" variant="outline" data-settings-cancel onClick={() => navigate('/dashboard')} className="h-11 w-full rounded-full bg-white/80 text-base sm:h-12">Cancel</Button>
            <Button type="button" data-settings-save disabled={loading} className="h-11 w-full rounded-full bg-gradient-romantic text-base text-white sm:h-12" onClick={handleSave}>
              {loading ? 'Saving...' : 'Save profile'}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
};

export default Settings;
