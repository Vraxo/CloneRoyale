import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const workerSource = await readFile("dist/service-worker.js", "utf8");
const cacheName = workerSource.match(/const CACHE_NAME = ("[^"]+");/)?.[1];
const precacheStart = workerSource.indexOf("const PRECACHE_URLS = ") + "const PRECACHE_URLS = ".length;
const precacheEnd = workerSource.indexOf(";", precacheStart);
assert.ok(cacheName, "Generated service worker must declare its cache name.");
assert.ok(precacheStart >= "const PRECACHE_URLS = ".length && precacheEnd > precacheStart, "Generated service worker must declare its precache list.");

const currentCacheName = JSON.parse(cacheName);
const precacheUrls = JSON.parse(workerSource.slice(precacheStart, precacheEnd));
assert.ok(precacheUrls.includes("/"), "The app shell must be included in the offline cache.");
assert.ok(precacheUrls.length > 1, "The offline cache should include built game assets.");

const origin = "https://clone-royale.test";
const cacheStore = new Map();

function cacheKey(request) {
  const value = typeof request === "string" ? request : request.url;
  return new URL(value, origin).href;
}

class MemoryCache {
  constructor() {
    this.entries = new Map();
  }

  async put(request, response) {
    this.entries.set(cacheKey(request), response.clone());
  }

  async match(request) {
    const response = this.entries.get(cacheKey(request));
    return response?.clone();
  }

  async keys() {
    return [...this.entries.keys()].map(url => new Request(url));
  }
}

const caches = {
  async open(name) {
    if (!cacheStore.has(name)) cacheStore.set(name, new MemoryCache());
    return cacheStore.get(name);
  },
  async keys() {
    return [...cacheStore.keys()];
  },
  async delete(name) {
    return cacheStore.delete(name);
  }
};

const previousCacheName = "clone-royale-previous";
const previousCache = await caches.open(previousCacheName);
const reusableAsset = precacheUrls.find(url => url.startsWith("/assets/"));
assert.ok(reusableAsset, "Build should contain at least one hashed /assets file.");
await previousCache.put(reusableAsset, new Response("previously cached immutable asset"));

const networkRequests = [];
let offline = false;
async function mockFetch(request) {
  const url = new URL(typeof request === "string" ? request : request.url, origin);
  networkRequests.push(url.pathname);
  if (offline) throw new Error("Network unavailable");
  return new Response("network:" + url.pathname, {
    status: 200,
    headers: { "content-type": url.pathname.endsWith(".js") ? "text/javascript" : "text/plain" }
  });
}

function createWorker(source, activeWorker = null) {
  const listeners = new Map();
  let skipWaitingCalled = false;
  const self = {
    location: { origin },
    registration: { active: activeWorker },
    clients: {
      async matchAll() { return []; },
      async claim() {}
    },
    async skipWaiting() { skipWaitingCalled = true; },
    addEventListener(type, listener) { listeners.set(type, listener); }
  };
  vm.runInNewContext(source, { self, caches, fetch: mockFetch, URL, Request, Response, Error });

  return {
    async dispatch(type, event) {
      const listener = listeners.get(type);
      assert.ok(listener, "Service worker must register " + type + " handler.");
      listener(event);
      if (event.pending) await event.pending;
      if (event.response) return await event.response;
    },
    get skipWaitingCalled() { return skipWaitingCalled; }
  };
}

const firstInstall = createWorker(workerSource);
await firstInstall.dispatch("install", {
  waitUntil(promise) { this.pending = promise; }
});

const installedCache = await caches.open(currentCacheName);
assert.equal((await installedCache.keys()).length, 0, "First installation must not download game files.");
assert.equal(networkRequests.length, 0, "First launch must not trigger an offline download.");

await firstInstall.dispatch("activate", {
  waitUntil(promise) { this.pending = promise; }
});
assert.ok((await caches.keys()).includes(previousCacheName), "An existing offline cache must remain until preparation succeeds.");

await firstInstall.dispatch("message", {
  data: { type: "PREPARE_OFFLINE" },
  waitUntil(promise) { this.pending = promise; }
});

const preparedKeys = await installedCache.keys();
assert.equal(preparedKeys.length, precacheUrls.length, "Explicit offline preparation must cache every precache URL.");
assert.ok(!networkRequests.includes(reusableAsset), "Unchanged hashed assets must be reused from the previous cache.");
assert.ok(networkRequests.includes("/"), "The app shell must be fetched when offline preparation is requested.");
assert.ok(!(await caches.keys()).includes(previousCacheName), "Successful preparation must remove the previous cache.");

offline = true;
let offlineResponse;
await firstInstall.dispatch("fetch", {
  request: { method: "GET", url: origin + "/", mode: "navigate" },
  respondWith(promise) { this.response = promise; }
}).then(response => { offlineResponse = response; });

assert.ok(offlineResponse, "Offline navigation must return a response.");
assert.match(await offlineResponse.text(), /^network:\//, "Offline navigation must serve the cached app shell.");

offline = false;
const nextCacheName = "clone-royale-next";
const updatedSource = workerSource.replace(JSON.stringify(currentCacheName), JSON.stringify(nextCacheName));
const updateWorker = createWorker(updatedSource, {});
const requestsBeforeUpdate = networkRequests.length;

await updateWorker.dispatch("install", {
  waitUntil(promise) { this.pending = promise; }
});

const updatedCache = await caches.open(nextCacheName);
assert.equal((await updatedCache.keys()).length, precacheUrls.length, "An update must stage the complete new app before becoming ready.");
assert.ok(networkRequests.length > requestsBeforeUpdate, "Changed app files must download while the update is staged.");
assert.ok((await caches.keys()).includes(currentCacheName), "The active version's cache must remain until the update is activated.");
assert.equal(updateWorker.skipWaitingCalled, false, "A staged update must wait instead of interrupting active tabs.");

await updateWorker.dispatch("message", {
  data: { type: "SKIP_WAITING" },
  waitUntil(promise) { this.pending = promise; }
});
assert.equal(updateWorker.skipWaitingCalled, true, "The player action must activate the waiting update.");

await updateWorker.dispatch("activate", {
  waitUntil(promise) { this.pending = promise; }
});
assert.ok(!(await caches.keys()).includes(currentCacheName), "Activation must clean up the previous version's cache.");
assert.ok((await caches.keys()).includes(nextCacheName), "The updated app cache must remain available.");

console.log("PWA smoke test passed: optional first install, offline preparation, staged updates, deferred activation, and old-cache cleanup.");
