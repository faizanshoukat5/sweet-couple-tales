import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/**
 * public/sw.js is the file that puts notifications in the phone's panel and opens the app when one is tapped. It runs
 * here against a stand-in for the worker environment, so a mistake in it shows up before it is on someone's phone.
 */
const source = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');

type Handler = (e: any) => void; // eslint-disable-line @typescript-eslint/no-explicit-any

function boot(opts: { clients?: { url: string }[] } = {}) {
  const handlers: Record<string, Handler> = {};
  const shown: { title: string; options: any }[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
  const calls: string[] = [];
  const clients = (opts.clients ?? []).map(c => ({
    url: c.url,
    focus: async () => { calls.push(`focus ${c.url}`); },
    navigate: async (u: string) => { calls.push(`navigate ${u}`); },
  }));
  const self = {
    location: { origin: 'https://app.example' },
    skipWaiting: () => calls.push('skipWaiting'),
    addEventListener: (type: string, fn: Handler) => { handlers[type] = fn; },
    registration: { showNotification: async (title: string, options: unknown) => { shown.push({ title, options }); } },
    clients: {
      claim: async () => { calls.push('claim'); },
      matchAll: async () => clients,
      openWindow: async (u: string) => { calls.push(`open ${u}`); },
    },
  };
  vm.runInNewContext(source, { self, URL, console });
  const waits: Promise<unknown>[] = [];
  const fire = async (type: string, event: Record<string, unknown>) => {
    handlers[type]({ ...event, waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await Promise.all(waits.splice(0));
  };
  return { handlers, shown, calls, fire };
}

const pushOf = (data: unknown) => ({ data: { json: () => data, text: () => (typeof data === 'string' ? data : JSON.stringify(data)) } });

// ---- it installs and takes over at once ----
{
  const w = boot();
  assert.ok(w.handlers.install && w.handlers.activate && w.handlers.push && w.handlers.notificationclick);
  await w.fire('install', {});
  await w.fire('activate', {});
  assert.deepEqual(w.calls, ['skipWaiting', 'claim']);
  assert.equal(w.handlers.fetch, undefined, 'it never touches a request');
}

// ---- a pushed reminder ----
{
  const w = boot();
  await w.fire('push', pushOf({ title: "Tomorrow: Dinner at Luigi's", body: 'Date night is tomorrow', tag: 'event-1-2026-12-18', url: '/dashboard/dates' }));
  assert.equal(w.shown.length, 1);
  assert.equal(w.shown[0].title, "Tomorrow: Dinner at Luigi's");
  const o = w.shown[0].options;
  assert.equal(o.body, 'Date night is tomorrow');
  assert.equal(o.tag, 'event-1-2026-12-18');
  assert.equal(o.renotify, false, 'a reminder replaces the older one quietly');
  assert.equal(o.icon, '/icon-192.png');
  assert.equal(o.badge, '/badge-96.png');
  assert.equal(o.data.url, '/dashboard/dates');
}

// ---- a pushed chat message buzzes again ----
{
  const w = boot();
  await w.fire('push', pushOf({ title: 'Sam', body: 'sent you a message', tag: 'chat', renotify: true, url: '/dashboard?chat=1' }));
  assert.equal(w.shown[0].options.renotify, true);
  assert.equal(w.shown[0].options.data.url, '/dashboard?chat=1');
}

// ---- odd pushes still show something (a push that shows nothing gets a phone's permission taken away) ----
{
  const w = boot();
  await w.fire('push', pushOf({ body: 'no title or tag' }));
  assert.equal(w.shown[0].title, 'CoupleConnect');
  assert.equal('tag' in w.shown[0].options, false, 'no tag, so no renotify either');
  assert.equal(w.shown[0].options.data.url, '/dashboard');
  await w.fire('push', { data: { json: () => { throw new Error('not json'); }, text: () => 'plain words' } });
  assert.equal(w.shown[1].options.body, 'plain words');
  await w.fire('push', {}); // no payload at all
  assert.equal(w.shown.length, 3);
  assert.equal(w.shown[2].title, 'CoupleConnect');
}

// ---- tapping a notification ----
const tap = (url?: string) => ({ notification: { data: url ? { url } : undefined, close: () => void 0 } });
{
  // the app is open on another page: bring it forward and go to the right page
  const w = boot({ clients: [{ url: 'https://app.example/dashboard' }] });
  await w.fire('notificationclick', tap('/dashboard/dates'));
  assert.deepEqual(w.calls, ['focus https://app.example/dashboard', 'navigate https://app.example/dashboard/dates']);
}
{
  // already on that page: just bring it forward
  const w = boot({ clients: [{ url: 'https://app.example/dashboard/dates' }] });
  await w.fire('notificationclick', tap('/dashboard/dates'));
  assert.deepEqual(w.calls, ['focus https://app.example/dashboard/dates']);
}
{
  // the app is closed: open it
  const w = boot();
  await w.fire('notificationclick', tap('/dashboard?chat=1'));
  assert.deepEqual(w.calls, ['open https://app.example/dashboard?chat=1']);
}
{
  // another site's window is never touched; no url means the dashboard
  const w = boot({ clients: [{ url: 'https://other.example/dashboard' }] });
  await w.fire('notificationclick', tap());
  assert.deepEqual(w.calls, ['open https://app.example/dashboard']);
}
{
  // the notification itself is dismissed
  const w = boot();
  let closed = false;
  await w.fire('notificationclick', { notification: { data: { url: '/dashboard' }, close: () => { closed = true; } } });
  assert.ok(closed);
}
{
  // a link that tries to leave the site is kept on the site
  const w = boot();
  await w.fire('notificationclick', tap('https://evil.example/phish'));
  assert.ok(w.calls[0].startsWith('open https://app.example/'), w.calls[0]);
}

console.log('serviceWorker: ok');
