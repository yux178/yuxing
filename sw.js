/* =========================================================
   字卡传讯 · PWA Service Worker
   负责安装占位与「点击通知回到网页」
   ========================================================= */
'use strict';

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const data = event.notification.data || {};
  const target = data.url || './index.html';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        try {
          if (client && 'focus' in client) {
            if (client.postMessage) client.postMessage({ type: 'zmk-notification-click' });
            return client.focus();
          }
        } catch (e) { /* 忽略单个窗口的异常 */ }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
      return null;
    })
  );
});

self.addEventListener('notificationclose', function () {
  /* 预留：用户划掉通知时的统计 */
});
