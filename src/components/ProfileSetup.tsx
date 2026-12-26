import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { CalendarIcon, Heart, User, Smile } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from '@/hooks/use-toast';
import SelectPartner from '@/components/SelectPartner';
import { AvatarUpload } from '@/components/AvatarUpload';
import { EMOJI_AVATARS } from '@/lib/avatarEmojis';
import { GenderPicker } from '@/components/GenderPicker';
import { loadCycleProfile, saveCycleProfile } from '@/components/home/cycle/cycleProfile';
import type { Gender } from '@/lib/cycleRole';
import { parseLocalDate } from '@/lib/cyclePhases';


interface ProfileSetupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}


interface ProfileData {
  display_name: string;
  partner_name: string;
  relationship_start_date: Date | null;
  avatar_url: string;
  avatar_emoji: string;
  first_goal: string;
}

const ProfileSetup = ({ open, onOpenChange }: ProfileSetupProps) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  // true once a name has been saved before: the dialog then says "edit your profile" instead of "welcome"
  const [existing, setExisting] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [gender, setGender] = useState<Gender | null>(null);
  // hidden until the database has the column
  const [askGender, setAskGender] = useState(false);

  const [profileData, setProfileData] = useState<ProfileData>({
    display_name: '',
    partner_name: '',
    relationship_start_date: null,
    avatar_url: '',
    avatar_emoji: '',
    first_goal: '',
  });

  const fetchProfile = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (data) {
        setExisting(!!data.display_name);
        setProfileData({
          display_name: data.display_name || '',
          partner_name: data.partner_name || '',
          relationship_start_date: data.relationship_start_date ? parseLocalDate(data.relationship_start_date) : null,
          avatar_url: data.avatar_url || '',
          avatar_emoji: data.avatar_emoji || '',
          first_goal: data.first_goal || '',
        });
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
      toast({
        title: "Error",
        description: "Failed to load profile data",
        variant: "destructive",
      });
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    if (open && user) {
      setInitialLoading(true);
      fetchProfile();
      void loadCycleProfile(user.id).then(p => { setGender(p.gender); setAskGender(p.supported); });
    }
  }, [open, user]);

  const [validationError, setValidationError] = useState<string | null>(null);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    if (!user) return;

    // Validate required fields
    if (!profileData.display_name || (!profileData.avatar_emoji && !profileData.avatar_url) || !profileData.partner_name || !profileData.relationship_start_date || (askGender && !gender)) {
      setValidationError('Please fill in all required fields.');
      return;
    }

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
        avatar_emoji: profileData.avatar_emoji,
        first_goal: profileData.first_goal,
      };

      const { error } = await supabase
        .from('profiles')
        .upsert(updateData, {
          onConflict: 'user_id'
        });

      if (error) throw error;
      if (askGender && gender && !(await saveCycleProfile(user.id, { gender }))) throw new Error('gender not saved');

      toast({
        title: "Profile Updated",
        description: "Your profile has been saved successfully!",
      });

      onOpenChange(false);
    } catch (error) {
      console.error('Error updating profile:', error);
      toast({
        title: "Error",
        description: "Failed to update profile",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const day = profileData.relationship_start_date ? format(profileData.relationship_start_date, 'yyyy-MM-dd') : '';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Phones: a sheet from the bottom, sized to what Safari actually leaves (dvh), with the title and Save always on
          screen and only the middle scrolling. Wider screens: the same, centred. */}
      <DialogContent
        data-profile-dialog
        onOpenAutoFocus={(e) => { e.preventDefault(); (e.target as HTMLElement).focus(); }}
        className="flex max-h-[calc(100dvh-0.75rem)] max-w-lg flex-col gap-0 overflow-hidden p-0 focus:outline-none max-sm:bottom-0 max-sm:top-auto max-sm:translate-y-0 max-sm:rounded-t-3xl max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=closed]:slide-out-to-bottom sm:max-h-[90dvh] [&>button]:right-2 [&>button]:top-2 [&>button]:grid [&>button]:h-11 [&>button]:w-11 [&>button]:place-items-center [&>button]:rounded-full [&>button_svg]:h-5 [&>button_svg]:w-5"
      >
        <div className="shrink-0 border-b border-border/60 px-14 pb-3 pt-4 text-center">
          <DialogTitle className="font-serif text-xl font-bold leading-tight text-rose-500 sm:text-2xl">
            {existing ? 'Edit your profile' : 'Welcome to CoupleConnect!'}
          </DialogTitle>
          <DialogDescription className="mt-1 text-xs sm:text-sm">
            {existing ? 'Your picture, names and anniversary' : 'Let’s set up your romantic profile'}
          </DialogDescription>
        </div>

        {initialLoading ? (
          <div className="flex items-center justify-center py-16" role="status" aria-label="Loading">
            <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary"></div>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div data-profile-scroll className="min-h-0 flex-1 space-y-6 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-4 sm:px-6">
          {/* Avatar/Emoji Picker */}
          <div className="space-y-2">
            <Label className="text-base font-medium">Your profile picture</Label>
            <AvatarUpload
              stackOnPhone
              value={profileData.avatar_url}
              emoji={profileData.avatar_emoji}
              name={profileData.display_name || 'You'}
              onChange={url => setProfileData(prev => ({ ...prev, avatar_url: url, avatar_emoji: url ? '' : prev.avatar_emoji }))}
              actions={
                // the emojis are not on screen all the time: one option opens them, picking one closes it again
                // (modal: without it a finger cannot scroll the grid while this dialog is open)
                <Popover modal open={emojiOpen} onOpenChange={setEmojiOpen}>
                  <PopoverTrigger asChild>
                    <Button type="button" variant="outline" data-use-emoji className="h-10 rounded-full bg-white/80 px-4">
                      <Smile className="h-4 w-4" /> Use emoji
                      {profileData.avatar_emoji && !profileData.avatar_url && (
                        <span className="text-base leading-none" aria-hidden>{profileData.avatar_emoji}</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="start" collisionPadding={8} className="w-auto max-w-[calc(100vw-1rem)] p-2" data-emoji-grid>
                    <div className="grid max-h-[min(20rem,calc(var(--radix-popover-content-available-height)-1.25rem))] grid-cols-6 gap-1 overflow-y-auto overscroll-contain min-[360px]:grid-cols-7">
                      {EMOJI_AVATARS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          data-emoji={emoji}
                          aria-label={`Use ${emoji}`}
                          className={cn(
                            "grid h-10 w-10 place-items-center rounded-full border border-transparent text-2xl transition-all hover:bg-rose-50",
                            profileData.avatar_emoji === emoji && !profileData.avatar_url && "border-rose-400 bg-rose-100"
                          )}
                          onClick={() => {
                            setProfileData(prev => ({ ...prev, avatar_emoji: emoji, avatar_url: '' }));
                            setEmojiOpen(false);
                          }}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              }
            />
          </div>

          {/* Display Name */}
          <div className="space-y-2">
            <Label htmlFor="display_name" className="text-base font-medium">
              Your Name
            </Label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                id="display_name"
                autoComplete="given-name"
                enterKeyHint="done"
                value={profileData.display_name}
                onChange={(e) => setProfileData(prev => ({ ...prev, display_name: e.target.value }))}
                placeholder="Enter your name"
                className="h-11 pl-10"
              />
            </div>
          </div>

          {askGender && (
            <div className="space-y-2">
              <Label className="text-base font-medium">Your gender</Label>
              <GenderPicker value={gender} onChange={setGender} />
              <p className="text-xs text-muted-foreground">Decides whether you track a cycle or follow your partner&rsquo;s.</p>
            </div>
          )}

          {/* Partner Selection */}
          <div className="space-y-2">
            <Label className="text-base font-medium">
              Select or Invite Your Partner
            </Label>
            {/* linking happens here: you invite, they accept. Saving the form never links anyone. */}
            <SelectPartner compact />
          </div>

          {/* Partner Name */}
          <div className="space-y-2">
            <Label htmlFor="partner_name" className="text-base font-medium">
              Partner's Name
            </Label>
            <div className="relative">
              <Heart className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                id="partner_name"
                autoComplete="off"
                enterKeyHint="done"
                value={profileData.partner_name}
                onChange={(e) => setProfileData(prev => ({ ...prev, partner_name: e.target.value }))}
                placeholder="Enter your partner's name"
                className="h-11 pl-10"
              />
            </div>
          </div>

          {/* Relationship Start Date */}
          <div className="space-y-2">
            <Label htmlFor="anniversary" className="text-base font-medium">When did your love story begin?</Label>
            {/* phones get their own date wheel: a year back is one flick, not twelve taps on a little arrow */}
            <div className="relative sm:hidden">
              <input
                id="anniversary"
                type="date"
                value={day}
                max={format(new Date(), 'yyyy-MM-dd')}
                onChange={(e) => setProfileData(prev => ({ ...prev, relationship_start_date: e.target.value ? parseLocalDate(e.target.value) : null }))}
                className={cn(
                  "h-11 w-full min-w-0 appearance-none rounded-md border border-input bg-background px-3 text-base [&::-webkit-date-and-time-value]:text-left",
                  !day && "text-transparent"
                )}
              />
              {!day && <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground">Select your anniversary</span>}
            </div>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className={cn(
                    "hidden w-full justify-start text-left font-normal sm:inline-flex",
                    !profileData.relationship_start_date && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {profileData.relationship_start_date
                    ? format(profileData.relationship_start_date, "PPP")
                    : "Select your anniversary"
                  }
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={profileData.relationship_start_date || undefined}
                  defaultMonth={profileData.relationship_start_date || undefined}
                  onSelect={(date) => setProfileData(prev => ({
                    ...prev,
                    relationship_start_date: date || null
                  }))}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* (the "first relationship goal" field was removed; a goal saved earlier is still carried through on save, never wiped) */}
          </div>

          {/* always in reach, and clear of the home bar at the bottom of an iPhone */}
          <div className="shrink-0 border-t border-border/60 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-6">
            {validationError && (
              <div role="alert" className="mb-2 text-center text-sm text-red-500">{validationError}</div>
            )}
            <div className="flex gap-3">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="h-11 flex-1">
                Cancel
              </Button>
              <Button type="submit" disabled={loading} className="h-11 flex-1 bg-gradient-romantic text-white">
                {loading ? 'Saving...' : existing ? 'Save changes' : 'Save & Continue'}
              </Button>
            </div>
          </div>
        </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ProfileSetup;