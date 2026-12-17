import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './useAuth';
import { toast } from '@/hooks/use-toast';
import { disableNotifications, enableNotifications, isOptedOut, notifyState, sendTest, showNotice, type NotifyState } from '@/lib/pushClient';

/**
 * Everything a notifications switch needs: what the browser allows right now, whether THIS account has them on, and the
 * three actions (turn on, turn off, send a test). It re-reads the browser's answer when you come back to the tab, so
 * changing the permission in the browser's own settings shows up without a reload.
 */
export function useNotifyControls() {
  const { user } = useAuth();
  const uid = user?.id;
  const [state, setState] = useState<NotifyState>(() => notifyState());
  const [off, setOff] = useState(() => (uid ? isOptedOut(uid) : false));
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    setState(notifyState());
    setOff(uid ? isOptedOut(uid) : false);
  }, [uid]);

  useEffect(() => {
    refresh();
    const onVis = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVis);
    let status: PermissionStatus | null = null;
    try {
      void navigator.permissions?.query({ name: 'notifications' as PermissionName }).then(s => { status = s; s.onchange = refresh; }).catch(() => undefined);
    } catch { /* no Permissions API */ }
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      if (status) status.onchange = null;
    };
  }, [refresh]);

  const enable = useCallback(async () => {
    if (!uid) return false;
    setBusy(true);
    try {
      const r = await enableNotifications(uid);
      refresh();
      if (r.state === 'granted') {
        void showNotice('Notifications are on \u{1F495}', { body: 'We’ll remind you about your events and tell you when your partner writes.', tag: 'welcome' });
        toast({ title: 'Notifications are on', description: 'Your events and messages will show up in your notification panel.' });
        return true;
      }
      if (r.state === 'denied') toast({ title: 'Notifications are blocked', description: 'Allow them for this site in your browser settings, then come back.', variant: 'destructive' });
      return false;
    } finally {
      setBusy(false);
    }
  }, [uid, refresh]);

  const disable = useCallback(async () => {
    if (!uid) return;
    setBusy(true);
    try {
      await disableNotifications(uid);
      refresh();
      toast({ title: 'Notifications are off', description: 'You can turn them back on any time.' });
    } finally {
      setBusy(false);
    }
  }, [uid, refresh]);

  const test = useCallback(async () => {
    if (!uid) return;
    setBusy(true);
    try {
      const r = await sendTest(uid);
      if (r.server === 'sent') toast({ title: 'Test sent', description: 'You should see two notifications: one from this page and one from the server.' });
      else if (r.local) toast({ title: 'Test sent', description: r.server === 'no-device' ? 'This page can show notifications. Your phone has not been registered for push yet.' : 'This page can show notifications. Alerts while the app is closed need the one-time server set-up.' });
      else toast({ title: 'Could not show a notification', description: 'Check that notifications are allowed for this site.', variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  }, [uid]);

  return { state, off, on: state === 'granted' && !off, busy, enable, disable, test };
}
