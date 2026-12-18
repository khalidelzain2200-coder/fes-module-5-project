// Service worker: when a movie poster is missing (404) or fails to load, serve a
// local "Movie Poster Not Available" image instead, so no broken images appear
// and the browser console stays free of failed-image errors.
const PLACEHOLDER = "./assets/poster-placeholder.png";
const POSTER_HOSTS = ["images.metahub.space", "live.metahub.space"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open("flix-placeholder-v1")
      .then((cache) => cache.add(PLACEHOLDER))
      .catch(() => null)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

async function placeholderResponse() {
  const cached = await caches.match(PLACEHOLDER);
  if (cached) return cached;
  return fetch(PLACEHOLDER);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.destination !== "image") return;
  let url;
  try {
    url = new URL(request.url);
  } catch (e) {
    return;
  }
  if (!POSTER_HOSTS.includes(url.hostname)) return;

  // live.metahub.space allows CORS, so the real status can be read.
  // (images.metahub.space redirects there without CORS headers.)
  const directUrl = "https://live.metahub.space" + url.pathname + url.search;

  event.respondWith(
    fetch(directUrl, { mode: "cors", credentials: "omit" })
      .then((response) => (response.ok ? response : placeholderResponse()))
      .catch(() => placeholderResponse())
  );
});
