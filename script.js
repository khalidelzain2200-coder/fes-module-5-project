// Simplified Flix - Module 5 Final Project
// Live movie data from the public, keyless Cinemeta API (CORS enabled).

const SEARCH_URL = "https://v3-cinemeta.strem.io/catalog/movie/top/search=";
const META_URL = "https://v3-cinemeta.strem.io/meta/movie/";
const DEFAULT_QUERY = "Avengers";
const LIVE_SEARCH_DELAY = 500; // ms to wait after typing before searching
const META_TIMEOUT = 6000; // ms before we stop waiting for a movie's details

const searchForm = document.getElementById("searchForm");
const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const resultsQuery = document.getElementById("resultsQuery");
const resultsCount = document.getElementById("resultsCount");
const moviesGrid = document.getElementById("moviesGrid");
const loader = document.getElementById("loader");
const loaderText = document.getElementById("loaderText");
const stateMessage = document.getElementById("stateMessage");
const stateIcon = document.getElementById("stateIcon");
const stateTitle = document.getElementById("stateTitle");
const stateText = document.getElementById("stateText");

// App state
let movies = []; // results exactly as the API returned them (relevance order)
let currentQuery = "";
let requestId = 0; // lets us ignore responses from older searches
let debounceTimer = null;

/* ---------------- Helpers ---------------- */

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function stripHtml(value) {
  return String(value ?? "")
    .replace(/<[^>]*>/g, "")
    .trim();
}

// "2019" -> 2019, "2012-2014" -> 2012, missing -> null
function parseYear(value) {
  const match = String(value ?? "").match(/\d{4}/);
  return match ? Number(match[0]) : null;
}

async function fetchJson(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/* ---------------- UI states ---------------- */

function showLoading(query) {
  loaderText.textContent = 'Searching for "' + query + '"...';
  loader.hidden = false;
  stateMessage.hidden = true;
  moviesGrid.innerHTML = skeletonCards(10);
  moviesGrid.setAttribute("aria-busy", "true");
  resultsQuery.textContent = query;
  resultsCount.textContent = "";
}

function hideLoading() {
  loader.hidden = true;
  moviesGrid.removeAttribute("aria-busy");
}

function showState(icon, title, text) {
  moviesGrid.innerHTML = "";
  stateIcon.textContent = icon;
  stateTitle.textContent = title;
  stateText.textContent = text;
  stateMessage.hidden = false;
}

function skeletonCards(count) {
  let html = "";
  for (let i = 0; i < count; i++) {
    html +=
      '<div class="movie-card movie-card--skeleton" aria-hidden="true">' +
      '<div class="movie-card__poster"></div>' +
      '<div class="movie-card__body">' +
      '<div class="sk-line sk-line--title"></div>' +
      '<div class="sk-line sk-line--short"></div>' +
      '<div class="sk-line"></div>' +
      "</div></div>";
  }
  return html;
}

/* ---------------- Data ---------------- */

// Turn a search result + its details into one flat movie object
function normalizeMovie(item, meta, index) {
  meta = meta || {};
  const genres = Array.isArray(meta.genres)
    ? meta.genres
    : Array.isArray(meta.genre)
      ? meta.genre
      : [];
  const yearLabel = item.releaseInfo || meta.year || meta.releaseInfo || "";
  const rating = parseFloat(meta.imdbRating);
  return {
    id: item.id,
    index: index, // original API order, used for "Default"
    title: item.name || meta.name || "Untitled",
    yearLabel: yearLabel ? String(yearLabel) : "",
    year: parseYear(yearLabel || meta.released),
    poster: item.poster || meta.poster || "",
    rating: Number.isFinite(rating) && rating > 0 ? rating.toFixed(1) : "",
    genre: genres.slice(0, 2).join(", "),
    description: stripHtml(meta.description),
  };
}

async function searchMovies(rawQuery) {
  const query = rawQuery.trim();
  if (!query) {
    currentQuery = "";
    movies = [];
    hideLoading();
    resultsQuery.textContent = "-";
    resultsCount.textContent = "";
    showState("🔎", "Search for a movie", "Type a movie title in the search bar above.");
    return;
  }

  const thisRequest = ++requestId;
  currentQuery = query;
  showLoading(query);

  try {
    const data = await fetchJson(
      SEARCH_URL + encodeURIComponent(query) + ".json",
      15000
    );
    const items = Array.isArray(data.metas) ? data.metas : [];

    // Fetch rating, genre and description for each movie in parallel.
    // If one movie's details fail, the card still shows poster, title and year.
    const details = await Promise.all(
      items.map((item) =>
        fetchJson(META_URL + encodeURIComponent(item.id) + ".json", META_TIMEOUT)
          .then((d) => d && d.meta)
          .catch(() => null)
      )
    );

    if (thisRequest !== requestId) return; // a newer search started

    movies = items.map((item, i) => normalizeMovie(item, details[i], i));
    hideLoading();
    renderMovies();
  } catch (error) {
    if (thisRequest !== requestId) return;
    movies = [];
    hideLoading();
    resultsCount.textContent = "";
    showState(
      "⚠️",
      "Something went wrong",
      "We couldn't load movies right now. Please check your connection and try again."
    );
  }
}

/* ---------------- Sorting & rendering ---------------- */

function getSortedMovies() {
  const list = movies.slice();
  const byTitle = (a, b) =>
    a.title.localeCompare(b.title, undefined, { sensitivity: "base", numeric: true });
  // Movies without a year always go last
  const yearOf = (m, fallback) => (m.year === null ? fallback : m.year);

  switch (sortSelect.value) {
    case "a-z":
      return list.sort(byTitle);
    case "z-a":
      return list.sort((a, b) => byTitle(b, a));
    case "newest":
      return list.sort(
        (a, b) => yearOf(b, -Infinity) - yearOf(a, -Infinity) || byTitle(a, b)
      );
    case "oldest":
      return list.sort(
        (a, b) => yearOf(a, Infinity) - yearOf(b, Infinity) || byTitle(a, b)
      );
    default:
      return list.sort((a, b) => a.index - b.index);
  }
}

function posterHtml(movie) {
  if (!movie.poster) return placeholderHtml();
  return (
    '<img class="movie-card__img" src="' +
    escapeHtml(movie.poster) +
    '" alt="' +
    escapeHtml(movie.title) +
    ' poster" loading="lazy" decoding="async" />'
  );
}

function placeholderHtml() {
  return (
    '<div class="movie-card__poster-placeholder">Movie Poster<br />Not Available</div>'
  );
}

function cardHtml(movie) {
  return (
    '<article class="movie-card" data-id="' +
    escapeHtml(movie.id) +
    '" data-year="' +
    (movie.year ?? "") +
    '">' +
    '<div class="movie-card__poster">' +
    posterHtml(movie) +
    (movie.rating
      ? '<span class="movie-card__rating" title="IMDb rating">' +
        escapeHtml(movie.rating) +
        "</span>"
      : "") +
    "</div>" +
    '<div class="movie-card__body">' +
    '<h2 class="movie-card__title" title="' +
    escapeHtml(movie.title) +
    '">' +
    escapeHtml(movie.title) +
    "</h2>" +
    '<p class="movie-card__meta">' +
    '<span class="movie-card__year">' +
    escapeHtml(movie.yearLabel || "Year N/A") +
    "</span>" +
    (movie.genre
      ? '<span class="movie-card__genre">' + escapeHtml(movie.genre) + "</span>"
      : "") +
    "</p>" +
    (movie.description
      ? '<p class="movie-card__desc">' + escapeHtml(movie.description) + "</p>"
      : '<p class="movie-card__desc movie-card__desc--muted">No description available.</p>') +
    "</div></article>"
  );
}

function renderMovies() {
  resultsQuery.textContent = currentQuery;

  if (movies.length === 0) {
    resultsCount.textContent = "";
    showState(
      "🎬",
      'No movies found for "' + currentQuery + '"',
      "Try a different title or check your spelling."
    );
    return;
  }

  stateMessage.hidden = true;
  resultsCount.textContent =
    "(" + movies.length + (movies.length === 1 ? " movie)" : " movies)");
  moviesGrid.innerHTML = getSortedMovies().map(cardHtml).join("");

  // Fallback if a poster fails and the service worker isn't controlling the page
  moviesGrid.querySelectorAll(".movie-card__img").forEach((img) => {
    const fail = () => {
      img.outerHTML = placeholderHtml();
    };
    img.addEventListener("error", fail);
    if (img.complete && img.naturalWidth === 0) fail();
  });
}

/* ---------------- Events ---------------- */

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  clearTimeout(debounceTimer);
  searchMovies(searchInput.value);
  searchInput.blur();
});

// Live search while typing (debounced)
searchInput.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    const value = searchInput.value.trim();
    if (value && value.toLowerCase() !== currentQuery.toLowerCase()) {
      searchMovies(value);
    }
  }, LIVE_SEARCH_DELAY);
});

sortSelect.addEventListener("change", () => {
  if (movies.length > 0) renderMovies();
});

// Service worker swaps missing posters for a local placeholder (see sw.js)
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

// Initial default search so the page is populated on load
searchMovies(DEFAULT_QUERY);
