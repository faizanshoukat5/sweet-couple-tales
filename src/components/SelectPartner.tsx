import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { usePartnerId } from '@/hooks/usePartnerId';
import InviteShare from '@/components/InviteShare';
import { inviteLink } from '@/lib/pendingInvite';
import { User, UserPlus, Check, X, Clock } from 'lucide-react';

interface PartnerRequest {
  id: string;
  user1_id: string;
  user2_id: string;
  status: 'pending' | 'accepted' | 'rejected';
  requested_by: string;
  requested_at: string;
  profiles: {
    display_name: string;
    email: string;
    avatar_url?: string;
  };
}

/** `compact` drops the card around the invite box (for pages that already sit it inside a card and want it short). */
const SelectPartner = ({ onSelect, compact = false }: { onSelect?: (partnerId: string) => void; compact?: boolean }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingRequests, setPendingRequests] = useState<PartnerRequest[]>([]);
  const [sentRequests, setSentRequests] = useState<PartnerRequest[]>([]);
  const partnerId = usePartnerId();
  const [link, setLink] = useState('');

  const fetchRequests = async () => {
    if (!user) return;

    // profiles are private, so the database hands out the other person's name (and, for requests to me, their email)
    const { data, error } = await supabase.rpc('pending_partner_requests');
    if (error) {
      console.error('Error loading partner requests:', error);
      return;
    }

    const requests: PartnerRequest[] = (data ?? []).map(r => ({
      id: r.id,
      user1_id: r.user1_id,
      user2_id: r.user2_id,
      status: 'pending',
      requested_by: r.requested_by,
      requested_at: '',
      profiles: {
        display_name: r.display_name || 'Unknown',
        email: r.email ?? '',
        avatar_url: r.avatar_url ?? undefined,
      },
    }));
    setPendingRequests(requests.filter(r => r.requested_by !== user.id));
    setSentRequests(requests.filter(r => r.requested_by === user.id));
  };

  useEffect(() => {
    fetchRequests();
  }, [user]);

  // made ahead of time so the WhatsApp and Copy buttons work on the first tap. The database gives the same link back
  // while it is still good, and refuses once you have a partner: the box is then simply not shown.
  const userId = user?.id;
  useEffect(() => {
    let current = true;
    setLink('');
    if (userId && !partnerId) {
      supabase.rpc('create_partner_invite').then(({ data }) => {
        if (current && data) setLink(inviteLink(window.location.origin, data));
      });
    }
    return () => { current = false; };
  }, [userId, partnerId]);

  const sendPartnerRequest = async () => {
    if (!user || !email.trim()) return;

    setLoading(true);
    try {
      // First, find the user by email
      const { data: found, error: profileError } = await supabase.rpc('find_partner', { partner_email: email.trim() });

      if (profileError) throw profileError;

      const targetProfile = found?.[0];
      if (!targetProfile) {
        toast({
          title: "User not found",
          description: link ? "They don't have an account yet. Send them your invite link instead." : "No user found with that email address.",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      if (targetProfile.user_id === user.id) {
        toast({
          title: "Invalid request",
          description: "You cannot send a partner request to yourself.",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      // Check if already partners or has pending request
      const { data: existingCouple, error: coupleError } = await supabase
        .from('couples')
        .select('*')
        .or(`and(user1_id.eq.${user.id},user2_id.eq.${targetProfile.user_id}),and(user1_id.eq.${targetProfile.user_id},user2_id.eq.${user.id})`);

      if (coupleError) throw coupleError;

      const existing = existingCouple?.find(c => c.status !== 'rejected');
      if (existing) {
        if (existing.status === 'accepted') {
          toast({
            title: "Already partners",
            description: "You are already partners with this user.",
            variant: "destructive",
          });
        } else if (existing.status === 'pending') {
          toast({
            title: "Request pending",
            description: "There is already a pending request between you and this user.",
            variant: "destructive",
          });
        }
        setLoading(false);
        return;
      }

      // a declined request stays on record and would block a new one, so clear it first
      const declined = existingCouple?.map(c => c.id) ?? [];
      if (declined.length > 0) {
        const { error: clearError } = await supabase.from('couples').delete().in('id', declined);
        if (clearError) throw clearError;
      }

      // Create partner request
      const { error: insertError } = await supabase
        .from('couples')
        .insert({
          user1_id: user.id,
          user2_id: targetProfile.user_id,
          status: 'pending',
          requested_by: user.id,
        });

      if (insertError) throw insertError;

      toast({
        title: "Partner request sent!",
        description: `Request sent to ${targetProfile.display_name || email}`,
      });

      setEmail('');
      fetchRequests();
    } catch (error) {
      console.error('Error sending partner request:', error);
      toast({
        title: "Error",
        description: "Failed to send partner request. Please try again.",
        variant: "destructive",
      });
    }
    setLoading(false);
  };

  const respondToRequest = async (requestId: string, accept: boolean) => {
    try {
      const { error } = await supabase
        .from('couples')
        .update({
          status: accept ? 'accepted' : 'rejected',
          responded_at: new Date().toISOString(),
        })
        .eq('id', requestId);

      if (error) throw error;

      toast({
        title: accept ? "Request accepted!" : "Request declined",
        description: accept 
          ? "You are now partners! You can chat and share memories together."
          : "The partner request has been declined.",
      });

      fetchRequests();
      if (accept) {
        // Get the partner ID and notify parent
        const request = pendingRequests.find(r => r.id === requestId);
        if (request) {
          onSelect?.(request.user1_id);
        }
      }
    } catch (error) {
      console.error('Error responding to request:', error);
      toast({
        title: "Error",
        description: "Failed to respond to request. Please try again.",
        variant: "destructive",
      });
    }
  };

  // compact (the Settings page): on a phone the box is a narrow card, so the Invite button sits under the email field (side by side from 640px)
  const sendRow = (
    <div className={compact ? 'flex flex-col gap-2 sm:flex-row' : 'flex gap-2'}>
      <Input
        type="email"
        placeholder="Enter your partner's email address"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        onKeyPress={(e) => e.key === 'Enter' && sendPartnerRequest()}
        className={compact ? 'h-10 min-w-0 rounded-xl bg-white/80 px-3 text-base max-sm:text-ellipsis max-sm:placeholder:text-[13px] sm:h-12' : undefined}
      />
      <Button type="button" onClick={sendPartnerRequest} disabled={loading || !email.trim()} className={compact ? 'h-10 shrink-0 rounded-full px-5 sm:h-12' : undefined}>
        {loading ? 'Sending...' : compact ? 'Invite' : 'Send Request'}
      </Button>
    </div>
  );

  // for a partner who has no account yet (and the quickest way for one who does)
  const linkBox = link && !partnerId && (
    <div className="space-y-2" data-invite-box>
      <p className="text-sm text-muted-foreground">Send your partner this link. No account needed yet.</p>
      <InviteShare link={link} />
      <p className="pt-1 text-sm text-muted-foreground">Or use their account email:</p>
    </div>
  );

  return (
    <div className={compact ? 'space-y-3' : 'space-y-6'}>
      {linkBox}
      {compact ? sendRow : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="w-5 h-5" />
              Send Partner Request
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {sendRow}
          </CardContent>
        </Card>
      )}

      {pendingRequests.length > 0 && (
        <Card>
          <CardHeader className={compact ? 'p-3 sm:p-6' : undefined}>
            <CardTitle className={compact ? 'flex items-center gap-2 text-base sm:text-2xl' : 'flex items-center gap-2'}>
              <Clock className="w-5 h-5 shrink-0" />
              Incoming Requests
            </CardTitle>
          </CardHeader>
          <CardContent className={compact ? 'space-y-3 p-3 pt-0 sm:p-6 sm:pt-0' : 'space-y-3'}>
            {pendingRequests.map((request) => (
              <div key={request.id} className={compact ? 'flex flex-col gap-2 p-2 border rounded-lg sm:flex-row sm:items-center sm:justify-between sm:p-3' : 'flex items-center justify-between p-3 border rounded-lg'}>
                <div className="flex min-w-0 items-center gap-3">
                  {request.profiles.avatar_url && (
                    <img
                      src={request.profiles.avatar_url}
                      alt="Avatar"
                      className="w-10 h-10 shrink-0 rounded-full object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="font-medium break-words">{request.profiles.display_name}</p>
                    {request.profiles.email && <p className="text-sm text-muted-foreground break-all">{request.profiles.email}</p>}
                  </div>
                </div>
                <div className={compact ? 'flex flex-col gap-2 sm:flex-row' : 'flex gap-2'}>
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => respondToRequest(request.id, true)}
                  >
                    <Check className="w-4 h-4 mr-1" />
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => respondToRequest(request.id, false)}
                  >
                    <X className="w-4 h-4 mr-1" />
                    Decline
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {sentRequests.length > 0 && (
        <Card>
          <CardHeader className={compact ? 'p-3 sm:p-6' : undefined}>
            <CardTitle className={compact ? 'flex items-center gap-2 text-base sm:text-2xl' : 'flex items-center gap-2'}>
              <Clock className="w-5 h-5 shrink-0" />
              Sent Requests
            </CardTitle>
          </CardHeader>
          <CardContent className={compact ? 'space-y-3 p-3 pt-0 sm:p-6 sm:pt-0' : 'space-y-3'}>
            {sentRequests.map((request) => (
              <div key={request.id} className={compact ? 'flex flex-col items-start gap-2 p-2 border rounded-lg sm:flex-row sm:items-center sm:justify-between sm:p-3' : 'flex items-center justify-between p-3 border rounded-lg'}>
                <div className="flex min-w-0 items-center gap-3">
                  {request.profiles.avatar_url && (
                    <img
                      src={request.profiles.avatar_url}
                      alt="Avatar"
                      className="w-10 h-10 shrink-0 rounded-full object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="font-medium break-words">{request.profiles.display_name}</p>
                    {request.profiles.email && <p className="text-sm text-muted-foreground break-all">{request.profiles.email}</p>}
                  </div>
                </div>
                <Badge variant="outline" className="shrink-0">
                  <Clock className="w-3 h-3 mr-1" />
                  Pending
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default SelectPartner;