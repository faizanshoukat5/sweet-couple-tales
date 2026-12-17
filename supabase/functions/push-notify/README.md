# push-notify: notifications on a CLOSED phone

The app already shows notifications while it is open or in the background. This optional server part adds the
rest: the phone buzzes **with the app closed**, for

- the morning-of and evening-before reminder of every calendar event (and a week ahead for anniversaries / birthdays)
- "Sam sent you a message" when you are not on the app

Four one-time steps. The key pair is already generated; the public half is in `src/lib/pushClient.ts`, the private half is
in `vapid-private-key.local` next to this file (git-ignored: never commit it).

1. **Tables.** Supabase dashboard -> SQL editor -> run `supabase/migrations/20261218000000_push_notifications.sql`.

2. **Secrets and the function.** In a terminal, in this project folder (signed in with `npx supabase login`):

   ```
   npx supabase secrets set VAPID_PUBLIC_KEY=BKHT7fJChaTmKzXxSjhFytd9DjbRw4FG-1WgRMvpop0wxX2lMXFihExIhdwSOVqzIexv41RnF7idXW4WNytT0mk
   npx supabase secrets set VAPID_PRIVATE_KEY=<the line inside vapid-private-key.local>
   npx supabase secrets set CRON_SECRET=<any long random text you make up>
   npx supabase secrets set VAPID_SUBJECT=mailto:you@example.com
   npx supabase functions deploy push-notify
   ```

   (`VAPID_SUBJECT` is your own contact address, shown only to the phone makers' push services. Leave it out to use your
   project's address instead.)

3. **The schedule** (what sends the reminders): SQL editor -> run `supabase/push-reminders-cron.sql` after putting your
   `CRON_SECRET` in it. It calls the function every 15 minutes.

4. **Put the app on an https address** (the deployed site). Notifications do not exist on `http://192.168...`.
   Then on the phone: Profile settings -> Notifications -> Turn on -> Send a test. You should get two notifications, one
   from the page and one from the server. If only the first arrives, steps 1-2 are not finished yet.

On an **iPhone/iPad**: notifications only exist for an app added to the Home Screen (Share -> Add to Home Screen), iOS 16.4 or newer.

How reminders are timed: each phone reports its own time zone, so "8 in the morning" is the phone's morning. Every reminder
is written to `push_reminder_log` before it is sent, so it goes out exactly once even if two runs overlap.
