import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

/** The quick reactions offered in a message's menu. */
export const QUICK_REACTIONS = ['❤️', '😂', '😮', '😢', '🙏', '👍'] as const;

export type Reaction = { message_id: string; user_id: string; emoji: string };
/** one emoji on a message: how many people used it, and whether one of them is you */
export type ReactionGroup = { emoji: string; count: number; mine: boolean };

const key = (r: { message_id: string; user_id: string }) => `${r.message_id}:${r.user_id}`;

/**
 * Emoji reactions for one conversation: one reaction per person per message (a different emoji replaces yours,
 * the same one takes it back). Kept in step live over Supabase realtime, so a reaction shows on both phones at once.
 * Table: `message_reactions` (see supabase/migrations/20261202000000_chat_reactions_edit_unsend.sql).
 */
export function useMessageReactions(userId: string | undefined, partnerId: string | null, onError?: () => void) {
  const [map, setMap] = useState<Record<string, Reaction>>({});
  const mapRef = useRef(map);
  mapRef.current = map;
  const errorRef = useRef(onError);
  errorRef.current = onError;

  // just the two of us: ignore anything from anyone else
  const isOurs = useCallback((r: Partial<Reaction> | null | undefined): r is Reaction =>
    !!r && !!r.message_id && !!r.user_id && !!r.emoji && (r.user_id === userId || r.user_id === partnerId), [userId, partnerId]);

  useEffect(() => {
    if (!userId || !partnerId) { setMap({}); return; }
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from('message_reactions')
        .select('message_id, user_id, emoji')
        .in('user_id', [userId, partnerId]);
      if (cancelled) return;
      if (error) { console.warn('Reactions are not available yet:', error.message); setMap({}); return; }
      const next: Record<string, Reaction> = {};
      for (const r of (data ?? []) as Reaction[]) if (isOurs(r)) next[key(r)] = r;
      setMap(next);
    })();

    const channel = supabase
      .channel(`reactions-${[userId, partnerId].sort().join('-')}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'message_reactions' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          const old = payload.old as Partial<Reaction>;
          if (old?.message_id && old?.user_id) setMap((m) => { const n = { ...m }; delete n[key(old as Reaction)]; return n; });
          return;
        }
        const row = payload.new as Partial<Reaction>;
        if (isOurs(row)) setMap((m) => ({ ...m, [key(row)]: { message_id: row.message_id, user_id: row.user_id, emoji: row.emoji } }));
      })
      .subscribe();

    return () => { cancelled = true; supabase.removeChannel(channel); };
  }, [userId, partnerId, isOurs]);

  /** React with `emoji`; the same emoji again takes your reaction back. */
  const react = useCallback(async (messageId: string, emoji: string) => {
    if (!userId || messageId.startsWith('temp-')) return;
    const mine = { message_id: messageId, user_id: userId };
    const before = mapRef.current[key(mine)];
    const removing = before?.emoji === emoji;

    // show it straight away; put it back if the save fails
    setMap((m) => {
      const n = { ...m };
      if (removing) delete n[key(mine)]; else n[key(mine)] = { ...mine, emoji };
      return n;
    });
    const { error } = removing
      ? await supabase.from('message_reactions').delete().eq('message_id', messageId).eq('user_id', userId)
      : await supabase.from('message_reactions').upsert({ ...mine, emoji }, { onConflict: 'message_id,user_id' });
    if (error) {
      console.error('Could not save the reaction:', error);
      setMap((m) => {
        const n = { ...m };
        if (before) n[key(mine)] = before; else delete n[key(mine)];
        return n;
      });
      errorRef.current?.();
    }
  }, [userId]);

  /** message id -> its emoji, grouped (yours first within a tie), plus the emoji you used */
  const byMessage = useMemo(() => {
    const out: Record<string, { groups: ReactionGroup[]; mine: string | null }> = {};
    for (const r of Object.values(map)) {
      const e = (out[r.message_id] ??= { groups: [], mine: null });
      const g = e.groups.find((x) => x.emoji === r.emoji);
      const isMine = r.user_id === userId;
      if (g) { g.count += 1; g.mine = g.mine || isMine; } else e.groups.push({ emoji: r.emoji, count: 1, mine: isMine });
      if (isMine) e.mine = r.emoji;
    }
    for (const e of Object.values(out)) e.groups.sort((a, b) => b.count - a.count || Number(b.mine) - Number(a.mine));
    return out;
  }, [map, userId]);

  return { byMessage, react };
}
