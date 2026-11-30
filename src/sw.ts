/// <reference lib="webworker" />
// FanFlow service worker: offline app shell + Web Push (FCM data messages). No Firebase SDK here.
import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { StaleWhileRevalidate } from 'workbox-strategies';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: (string | { url: string; revision: string | null })[] };

// autoUpdate: a new version takes over right away (same behaviour as before injectManifest).
void self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html')));
registerRoute(({ url }) => /^https:\/\/fonts\.(googleapis|gstatic)\.com$/.test(url.origin), new StaleWhileRevalidate({ cacheName: 'fonts' }));

type Payload = { title?: string; body?: string; url?: string; tag?: string };

self.addEventListener('push', (event) => {
  let d: Payload = {};
  try { const j = event.data?.json(); d = (j?.data ?? j ?? {}) as Payload; } catch { /* non-JSON push */ }
  // Only same-app paths may be opened from a notification.
  const url = typeof d.url === 'string' && d.url.startsWith('/') && !d.url.startsWith('//') ? d.url : '/';
  event.waitUntil(self.registration.showNotification(d.title || 'FanFlow', {
    body: d.body || 'มีอัปเดตใหม่',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: d.tag || 'fanflow',
    data: { url },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data?.url as string) || '/', self.location.origin).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = wins.find((w) => new URL(w.url).origin === self.location.origin);
    if (open) { await open.focus(); await (open as WindowClient).navigate(url).catch(() => undefined); return; }
    await self.clients.openWindow(url);
  })());
});
