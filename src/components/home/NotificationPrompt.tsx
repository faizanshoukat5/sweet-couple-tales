import { useEffect, useState } from 'react';
import { Bell, Share, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNotifyControls } from '@/hooks/useNotifyControls';
import { useHome } from './HomeContext';

/**
 * The friendly "turn on notifications?" ask, shown a couple of seconds after the dashboard opens (never straight away, never
 * while the chat is open). Browsers only allow the real permission question after a tap, so this card is that tap.
 *   - "Not now" keeps it away for a week; allowing, blocking or turning them off later is in Profile settings.
 *   - On an iPhone/iPad the browser tab cannot do notifications at all: the card explains Add to Home Screen instead.
 * It never appears when the browser already answered (allowed / blocked) or cannot show notifications.
 */
const QUIET_DAYS = 7;
const key = (uid: string) => `cc_notify_prompt_v1:${uid}`;

function snoozed(uid: string) {
  try {
    const at = Number(localStorage.getItem(key(uid)));
    return !!at && Date.now() - at < QUIET_DAYS * 86_400_000;
  } catch { return false; }
}

export function NotificationPrompt() {
  const { userId, partnerName, chatOpen } = useHome();
  const { state, enable, busy } = useNotifyControls();
  const [ready, setReady] = useState(false);
  const [gone, setGone] = useState(false);

  const askable = state === 'default' || state === 'needs-install';
  useEffect(() => {
    if (!askable || snoozed(userId)) return;
    const t = window.setTimeout(() => setReady(true), 2500);
    return () => window.clearTimeout(t);
  }, [askable, userId]);

  const later = () => {
    try { localStorage.setItem(key(userId), String(Date.now())); } catch { /* it just asks again next visit */ }
    setGone(true);
  };

  if (!askable || !ready || gone || chatOpen) return null;
  const install = state === 'needs-install';

  return (
    <div
      role="dialog"
      aria-label="Turn on notifications"
      data-notify-prompt
      className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 rounded-3xl border border-border bg-card p-4 shadow-[0_18px_44px_-18px_rgb(122_40_66/0.55)] animate-in fade-in slide-in-from-bottom-4 md:inset-x-auto md:bottom-6 md:left-6 md:w-[380px]"
    >
      <button type="button" onClick={later} aria-label="Not now" className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition hover:bg-accent">
        <X className="h-4 w-4" />
      </button>
      <div className="flex items-start gap-3 pr-6">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent text-primary">{install ? <Share className="h-5 w-5" /> : <Bell className="h-5 w-5" />}</span>
        <div className="min-w-0">
          <h2 className="font-serif text-base font-bold leading-tight text-foreground">{install ? 'Get notifications on your iPhone' : 'Never miss a moment'}</h2>
          <p className="mt-1 text-sm leading-snug text-muted-foreground">
            {install
              ? 'Tap Share, then "Add to Home Screen", and open CoupleConnect from there. Then you can turn notifications on.'
              : `Get a ping on your phone for your calendar events and when ${partnerName || 'your partner'} writes to you, even when the app is closed.`}
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        {install ? (
          <Button type="button" variant="romantic" className="h-11 flex-1 rounded-full" onClick={later}>Got it</Button>
        ) : (
          <>
            <Button type="button" variant="romantic" data-notify-enable disabled={busy} className="h-11 flex-1 rounded-full" onClick={async () => { await enable(); setGone(true); }}>
              <Bell className="h-4 w-4" /> Turn on
            </Button>
            <Button type="button" variant="outline" data-notify-later className="h-11 rounded-full px-5" onClick={later}>Not now</Button>
          </>
        )}
      </div>
    </div>
  );
}
