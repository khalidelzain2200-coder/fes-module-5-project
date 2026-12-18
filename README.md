# Simplified Flix - FES Module 5 Final Project

A responsive movie search app built with semantic HTML, modern CSS and vanilla JavaScript.

## Features
- Semantic HTML: `<nav>`, `<main>`, `<header>`, `<section>`, `<article>`, `<footer>`
- Live search against a public movie API (no API key required, CORS enabled)
- Default search ("Avengers") on page load, so the page is populated right away
- Search on Enter, on the search button, or live while typing (debounced)
- Movie cards with poster, title, year, IMDb rating, genre and description
- Sort dropdown: Default, A - Z, Z - A, Newest to Oldest, Oldest to Newest
- Visible loading spinner with skeleton cards while fetching
- Clean "no results", empty-search and network-error states
- "Movie Poster Not Available" placeholder for missing posters
- Responsive layout for desktop and mobile
- Relative paths only, so it works on GitHub Pages project URLs

## API
- Search: `https://v3-cinemeta.strem.io/catalog/movie/top/search=<query>.json`
- Details (rating, genre, description): `https://v3-cinemeta.strem.io/meta/movie/<imdb_id>.json`

Cinemeta is the public metadata service used by Stremio. OMDb was the suggested API,
but it requires an API key, and the iTunes Search API currently returns no results
for `media=movie` queries, so Cinemeta was chosen instead.

## Files
- `index.html` - page structure
- `style.css` - layout, design, loading/empty states, responsive rules
- `script.js` - fetching, rendering, searching, sorting
- `sw.js` - small service worker that swaps missing poster images for the local
  placeholder (keeps broken images and console errors away). The site works
  without it too; `script.js` also has an image error fallback.
- `assets/` - logo, background, favicon, poster placeholder

## Run locally
```bash
python3 -m http.server 8000
# open http://localhost:8000/
```
