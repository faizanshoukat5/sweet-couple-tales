import { useState } from 'react';
import { Check, Copy, MessageCircle, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { inviteMessage, whatsappShareUrl } from '@/lib/pendingInvite';

/** The ways to send an invite link: WhatsApp, the phone's share sheet (where there is one) and copy. */
const InviteShare = ({ link }: { link: string }) => {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast({ title: 'Link copied', description: 'Paste it in a message to your partner.' });
    } catch {
      toast({ title: 'Could not copy', description: 'Press and hold the link to copy it.', variant: 'destructive' });
    }
  };

  // closing the share sheet without sending counts as an error too, so there is nothing to report
  const share = () => navigator.share({ text: inviteMessage(link) }).catch(() => {});

  return (
    <div className="space-y-2" data-invite-share>
      <p className="select-all truncate rounded-lg border border-border/60 bg-white/70 px-3 py-2 text-xs text-muted-foreground" data-invite-link>{link}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button asChild className="h-10 rounded-full bg-[#1f9d55] px-4 sm:flex-1 text-white hover:bg-[#18824a]">
          <a href={whatsappShareUrl(link)} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="mr-1.5 h-4 w-4" /> WhatsApp
          </a>
        </Button>
        <Button type="button" variant="outline" className="h-10 rounded-full bg-white/80 px-4 sm:flex-1" onClick={copy}>
          {copied ? <Check className="mr-1.5 h-4 w-4" /> : <Copy className="mr-1.5 h-4 w-4" />}
          {copied ? 'Copied' : 'Copy link'}
        </Button>
        {canShare && (
          <Button type="button" variant="outline" className="h-10 rounded-full bg-white/80 px-4" onClick={share} aria-label="Share the link another way">
            <Share2 className="h-4 w-4 max-sm:mr-1.5" /> <span className="sm:hidden">Share</span>
          </Button>
        )}
      </div>
    </div>
  );
};

export default InviteShare;
