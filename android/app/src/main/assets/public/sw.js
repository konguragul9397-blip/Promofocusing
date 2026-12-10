/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-9b522e38'], (function (workbox) { 'use strict';

  self.addEventListener('message', event => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
      self.skipWaiting();
    }
  });

  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "offline.html",
    "revision": "03085f3e1f201a5e66eafdee2ece582b"
  }, {
    "url": "index.html",
    "revision": "3eea86f3239fc91848f1ede1d94b279e"
  }, {
    "url": "icon.svg",
    "revision": "c76f59841e7844f961dcef5c2c228e6c"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "13aae8c7690661aa4c1ffb97e83863f8"
  }, {
    "url": "assets/index-CZzs_aNt.js",
    "revision": null
  }, {
    "url": "assets/index-BRYOdexf.css",
    "revision": null
  }, {
    "url": "pwa-192x192.png",
    "revision": "2a224a577b9f9645ad1b6dd41a6a3327"
  }, {
    "url": "pwa-512x512.png",
    "revision": "7bb91057eea6cf7eea05b73d2f4082c1"
  }, {
    "url": "pwa-maskable-192x192.png",
    "revision": "c551d2ca76ab8462224578405d5c2bf6"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "956e91ac6c8cbcd54fb088c5f5db9e44"
  }, {
    "url": "manifest.json",
    "revision": "d1f99afb1f47dba5e202384eb4fbca2d"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//, /^\/offline\.html$/, /^\/version\.json$/]
  }));
  workbox.registerRoute(/\/version\.json$/i, new workbox.NetworkOnly(), 'GET');
  workbox.registerRoute(/^\/api\/.*/i, new workbox.NetworkOnly(), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.StaleWhileRevalidate({
    "cacheName": "promofocus-google-fonts-styles-v1",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "promofocus-google-fonts-files-v1",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 20,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(({
    request,
    sameOrigin
  }) => sameOrigin && request.destination === "image", new workbox.CacheFirst({
    "cacheName": "promofocus-theme-assets-v1",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 30,
      maxAgeSeconds: 2592000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
