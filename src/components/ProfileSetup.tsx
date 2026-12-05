import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { VisuallyHidden } from './ui/VisuallyHidden';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { CalendarIcon, Heart, User, Sparkles, Smile } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from '@/hooks/use-toast';
import SelectPartner from '@/components/SelectPartner';
import { AvatarUpload } from '@/components/AvatarUpload';

const EMOJI_AVATARS = [
  '😊','😍','🥰','😘','😎','🤩','🥳','😇','😻','💖','💘','💝','💞','💕','💓','💗','💙','💚','💛','🧡','💜','🖤','🤍','🤎','💋','🌹','🌸','🌻','🌼','🌺','🌷','🌟','✨','🎉','🎊','🎈','🎀','🎁','👩‍❤️‍👨','👩‍❤️‍👩','👨‍❤️‍👨'
];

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
  const [partnerId, setPartnerId] = useState<string>(''); // Separate state for partnerId
  // true once a name has been saved before: the dialog then says "edit your profile" instead of "welcome"
  const [existing, setExisting] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);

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
          relationship_start_date: data.relationship_start_date ? new Date(data.relationship_start_date) : null,
          avatar_url: data.avatar_url || '',
          avatar_emoji: data.avatar_emoji || '',
          first_goal: data.first_goal || '',
        });
      }
      // Fetch couple relationship
      const { data: coupleData } = await supabase
        .from('couples')
        .select('*')
        .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
        .maybeSingle();
      if (coupleData) {
        const otherId = coupleData.user1_id === user.id ? coupleData.user2_id : coupleData.user1_id;
        setPartnerId(otherId);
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
    }
  }, [open, user]);

  const [validationError, setValidationError] = useState<string | null>(null);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    if (!user) return;

    // Validate required fields
    if (!profileData.display_name || (!profileData.avatar_emoji && !profileData.avatar_url) || !partnerId || !profileData.partner_name || !profileData.relationship_start_date) {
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

      // Couple relationship logic: upsert into couples table
      if (partnerId) {
        const { error: coupleError } = await supabase
          .from('couples')
          .upsert({
            user1_id: user.id,
            user2_id: partnerId,
            requested_by: user.id,
            status: 'accepted'
          }, { onConflict: 'user1_id,user2_id' });
        if (coupleError) throw coupleError;
      }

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

  if (initialLoading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Welcome Banner */}
        <div className="flex flex-col items-center gap-2 mb-4">
          <span className="inline-flex items-center gap-2 text-2xl font-bold text-rose-500">
            <Heart className="w-7 h-7 animate-pulse text-rose-400" />
            {existing ? 'Edit your profile' : 'Welcome to CoupleConnect!'}
            <Sparkles className="w-5 h-5 text-yellow-400 ml-1 animate-bounce" />
          </span>
          <div className="text-muted-foreground text-center text-base">
            {existing ? 'Change your avatar, names and anniversary' : 'Let’s set up your romantic profile'}
          </div>
        </div>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Avatar/Emoji Picker */}
          <div className="space-y-2">
            <Label className="text-base font-medium">Your profile picture</Label>
            <AvatarUpload
              value={profileData.avatar_url}
              emoji={profileData.avatar_emoji}
              name={profileData.display_name || 'You'}
              onChange={url => setProfileData(prev => ({ ...prev, avatar_url: url, avatar_emoji: url ? '' : prev.avatar_emoji }))}
              actions={
                // the emojis are not on screen all the time: one option opens them, picking one closes it again
                <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
                  <PopoverTrigger asChild>
                    <Button type="button" variant="outline" data-use-emoji className="h-10 rounded-full bg-white/80 px-4">
                      <Smile className="h-4 w-4" /> Use emoji
                      {profileData.avatar_emoji && !profileData.avatar_url && (
                        <span className="text-base leading-none" aria-hidden>{profileData.avatar_emoji}</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-auto max-w-[calc(100vw-1.5rem)] p-2" data-emoji-grid>
                    <div className="grid grid-cols-7 gap-1 max-h-[min(20rem,60vh)] overflow-y-auto">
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
                value={profileData.display_name}
                onChange={(e) => setProfileData(prev => ({ ...prev, display_name: e.target.value }))}
                placeholder="Enter your name"
                className="pl-10"
              />
            </div>
            {profileData.display_name && (
              <div className="text-xs text-muted-foreground mt-1">Hi, <span className="font-semibold text-rose-500">{profileData.display_name}</span>!</div>
            )}
          </div>

          {/* Partner Selection */}
          <div className="space-y-2">
            <Label htmlFor="partner_id" className="text-base font-medium">
              Select or Invite Your Partner
            </Label>
            <SelectPartner
              onSelect={(partnerId: string) => setPartnerId(partnerId)}
            />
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
                value={profileData.partner_name}
                onChange={(e) => setProfileData(prev => ({ ...prev, partner_name: e.target.value }))}
                placeholder="Enter your partner's name"
                className="pl-10"
              />
            </div>
          </div>

          {/* Relationship Start Date */}
          <div className="space-y-2">
            <Label className="text-base font-medium">When did your love story begin?</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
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

          {/* Validation Error */}
          {validationError && (
            <div className="text-sm text-red-500 text-center mb-2">{validationError}</div>
          )}
          {/* Submit Buttons */}
          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="flex-1 bg-gradient-romantic text-white"
            >
              {loading ? 'Saving...' : existing ? 'Save changes' : 'Save & Continue'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ProfileSetup;