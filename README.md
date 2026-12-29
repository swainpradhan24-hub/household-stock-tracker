# Household Stock Tracker (PWA)

A small, mobile-first Progressive Web App built with plain HTML, CSS, and vanilla JavaScript. All data is saved locally in `localStorage` and works offline.

## Files

- `index.html` — App layout and native `<dialog>` modals
- `styles.css` — Mobile-first styles with touch-friendly controls
- `app.js` — Inventory state, `localStorage` persistence, Shopping checklist, and service worker registration
- `manifest.json` — PWA metadata using relative paths
- `sw.js` — Offline cache service worker
- `icons/` — App icons (`192x192` and `512x512`)

## Deploying to GitHub Pages

1. Push this folder's files to a GitHub repository (root or `docs/`).
2. In GitHub, open **Settings → Pages** and select the branch/folder.
3. Open the published HTTPS URL on your phone or desktop browser to use and install it as a PWA.

## Testing Locally

Service workers require `http://localhost` or HTTPS (not `file://`). Run any static file server from this folder, for example:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.
