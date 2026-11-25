import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";

const outputDirectory = resolve("dist");
const files = [];

async function collect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolutePath = join(directory, entry.name);
    if (entry.isDirectory()) {
      await collect(absolutePath);
    } else if (entry.isFile() && entry.name !== "service-worker.js") {
      const path = "/" + relative(outputDirectory, absolutePath).split(sep).join("/");
      const content = await readFile(absolutePath);
      files.push({ path, content });
    }
  }
}

await collect(outputDirectory);
files.sort((left, right) => left.path.localeCompare(right.path));

const revision = createHash("sha256");
for (const file of files) {
  revision.update(file.path);
  revision.update(file.content);
}
const cacheName = "clone-royale-" + revision.digest("hex").slice(0, 12);
const urls = ["/", ...files.map(file => file.path)];

const worker = `const CACHE_NAME = ${JSON.stringify(cacheName)};
const PRECACHE_URLS = ${JSON.stringify(urls)};

async function notifyClients(message) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of windows) client.postMessage(message);
}

async function prepareOffline() {
  const cache = await caches.open(CACHE_NAME);
  const previousNames = (await caches.keys()).filter(name => name.startsWith("clone-royale-") && name !== CACHE_NAME);
  const previousCaches = await Promise.all(previousNames.map(name => caches.open(name)));
  let completed = 0;
  await notifyClients({ type: "PRECACHE_PROGRESS", completed, total: PRECACHE_URLS.length });

  try {
    for (const url of PRECACHE_URLS) {
      let response;
      if (url.startsWith("/assets/")) {
        for (const previousCache of previousCaches) {
          response = await previousCache.match(url);
          if (response) break;
        }
      }
      if (!response) response = await fetch(url, { cache: "reload" });
      if (!response.ok) throw new Error("Could not download " + url + " (" + response.status + ").");
      await cache.put(url, response);
      completed += 1;
      await notifyClients({ type: "PRECACHE_PROGRESS", completed, total: PRECACHE_URLS.length });
    }
    await Promise.all(previousNames.map(name => caches.delete(name)));
    await notifyClients({ type: "PRECACHE_COMPLETE" });
  } catch (error) {
    await caches.delete(CACHE_NAME);
    await notifyClients({
      type: "PRECACHE_ERROR",
      message: error instanceof Error ? error.message : "A game file could not be downloaded."
    });
  }
}

async function stageUpdate() {
  const cache = await caches.open(CACHE_NAME);
  const previousNames = (await caches.keys()).filter(name => name.startsWith("clone-royale-") && name !== CACHE_NAME);
  const previousCaches = await Promise.all(previousNames.map(name => caches.open(name)));

  try {
    for (const url of PRECACHE_URLS) {
      let response;
      if (url.startsWith("/assets/")) {
        for (const previousCache of previousCaches) {
          response = await previousCache.match(url);
          if (response) break;
        }
      }
      if (!response) response = await fetch(url, { cache: "no-cache" });
      if (!response.ok) throw new Error("Could not stage " + url + " (" + response.status + ").");
      await cache.put(url, response);
    }
  } catch (error) {
    await caches.delete(CACHE_NAME);
    throw error;
  }
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    if (self.registration.active) await stageUpdate();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const keys = await cache.keys();
    const staged = PRECACHE_URLS.every(url => keys.some(request => new URL(request.url).pathname === url));
    if (staged) {
      const previousNames = (await caches.keys()).filter(name => name.startsWith("clone-royale-") && name !== CACHE_NAME);
      await Promise.all(previousNames.map(name => caches.delete(name)));
    }
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") {
    event.waitUntil(self.skipWaiting());
    return;
  }
  if (event.data?.type === "PREPARE_OFFLINE") {
    event.waitUntil(prepareOffline());
    return;
  }
  if (event.data?.type !== "GET_PRECACHE_STATUS") return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const keys = await cache.keys();
    event.source?.postMessage({
      type: "PRECACHE_STATUS",
      ready: PRECACHE_URLS.every(url => keys.some(request => new URL(request.url).pathname === url))
    });
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    try {
      return await fetch(request);
    } catch (error) {
      if (request.mode === "navigate") {
        const appShell = await cache.match("/");
        if (appShell) return appShell;
      }
      throw error;
    }
  })());
});
`;

await writeFile(join(outputDirectory, "service-worker.js"), worker);
console.log("Generated versioned service worker for " + files.length + " client files (" + cacheName + ").");
