import { useEffect, useState } from 'react';

const pad = (n: number) => String(n).padStart(2, '0');
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * Today's date as YYYY-MM-DD in the person's own time, kept up to date while the page stays open: it changes by itself just after
 * midnight (and when the phone wakes up again), so everything worked out from "today" (the cycle ring, which day is checked in)
 * moves on to the new day without a refresh.
 */
export function useTodayKey(): string {
  const [key, setKey] = useState(() => keyOf(new Date()));

  useEffect(() => {
    let timer = 0;
    const arm = () => {
      const now = new Date();
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2); // two seconds past midnight
      timer = window.setTimeout(() => { setKey(keyOf(new Date())); arm(); }, Math.max(1000, next.getTime() - now.getTime()));
    };
    arm();
    const wake = () => { if (!document.hidden) setKey(keyOf(new Date())); };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', wake);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('focus', wake);
    };
  }, []);

  return key;
}
