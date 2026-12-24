import { useState } from 'react';
import { Unlink } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

/** Ends the link between you two (either of you may). Asks first: the love notes between you go with the link. */
export function DisconnectPartner({ userId, partnerId, partnerName, onDone }: { userId: string; partnerId: string; partnerName: string; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const name = partnerName.trim() || 'your partner';

  const disconnect = async () => {
    setBusy(true);
    const { error } = await supabase
      .from('couples')
      .delete()
      .or(`and(user1_id.eq.${userId},user2_id.eq.${partnerId}),and(user1_id.eq.${partnerId},user2_id.eq.${userId})`);
    setBusy(false);
    if (error) {
      console.error('Could not disconnect:', error.message);
      toast({ title: 'Could not disconnect', description: 'Please try again.', variant: 'destructive' });
      return;
    }
    toast({ title: 'Disconnected', description: `You and ${name} are no longer linked.` });
    onDone();
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button type="button" data-disconnect disabled={busy} className="inline-flex min-h-[40px] items-center gap-1.5 self-start text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-destructive hover:underline disabled:opacity-60">
          <Unlink className="h-4 w-4" /> Disconnect
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent className="rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-serif text-2xl">Disconnect from {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            You will stop seeing each other's chat, memories, albums and cycle dates. The love notes between you are deleted. Your own memories stay, and you can invite each other again.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="rounded-full">Stay connected</AlertDialogCancel>
          <AlertDialogAction data-disconnect-confirm onClick={() => void disconnect()} className="rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90">
            Disconnect
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
