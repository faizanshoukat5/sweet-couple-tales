import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useChatLive } from '@/lib/chatLive';

/**
 * Keeps you "online" for your partner on EVERY page while you are signed in (the home page, Settings, the FAQ...), not only
 * on the dashboard. It renders nothing: it just holds open the couple's live connection (lib/chatLive.ts), which every
 * screen that shows the online dot, the typing note or the unread badge shares.
 */
export function LivePresence() {
  const { user } = useAuth();
  const myId = user?.id;
  const [partnerId, setPartnerId] = useState<string | null>(null);

  // the accepted partner (most recent accepted couple); keyed by the id, not the `user` object, which changes on every focus
  useEffect(() => {
    setPartnerId(null);
    if (!myId) return;
    let cancelled = false;
    supabase
      .from('couples')
      .select('user1_id, user2_id')
      .or(`user1_id.eq.${myId},user2_id.eq.${myId}`)
      .eq('status', 'accepted')
      .order('created_at', { ascending: false })
      .limit(1)
      .then(({ data, error }) => {
        if (cancelled || error || !data || data.length === 0) return;
        setPartnerId(data[0].user1_id === myId ? data[0].user2_id : data[0].user1_id);
      });
    return () => { cancelled = true; };
  }, [myId]);

  useChatLive(myId, partnerId);
  return null;
}
