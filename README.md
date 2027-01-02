# AV’S AI 2.0 — Offline Assistant

A beginner-friendly, installable website that works offline after its first successful visit. It uses only local HTML, CSS, and JavaScript: no cloud AI, API keys, account, server, or runtime dependencies.

## Run it

For service-worker support, serve the folder from `localhost` or an HTTPS static host. For example, with Python installed:

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000>, let the app load once, then disconnect or enable airplane mode and reload. On a supported browser, use **Install app** / **Add to Home Screen** to install it. Service workers require HTTPS or localhost; opening `index.html` directly from a file manager does not install the offline cache.

The public GitHub Pages version is served over HTTPS and can be installed from its browser menu. The service worker caches the app shell on first visit. Conversations and preferences are saved in that browser on that device.

## What the local assistant can do

- Answer a small set of built-in general-knowledge questions.
- Calculate basic arithmetic with parentheses and standard operator precedence.
- Draft simple email/message templates and make basic text edits.
- Report date and time from the device clock.
- Explain when a request is beyond its built-in knowledge.

This is **not a large language model** and does not search the web. It never presents its local rules as online AI. Review answers and writing suggestions, and verify important facts.

## Privacy and offline limits

- No network requests are used for chat or settings. The service worker only fetches the app files from the same site during installation/updates.
- Chat history and settings stay in local browser storage. Clearing site data removes them; this app does not sync or back up chats.
- Speech synthesis depends on voices installed on the device. Speech recognition is optional, browser-dependent, and some browsers use an internet service for recognition; typing always works offline.
- The connection indicator shows whether the device is online, while the assistant remains local either way.

## Project files

- `index.html`, `styles.css`: responsive interface and theme.
- `assistant-core.js`: small, local rules-based assistant and safe arithmetic parser.
- `app-offline.js`: chat history, settings, speech controls, and UI.
- `sw.js`, `manifest.webmanifest`: offline app-shell cache and install metadata.
- `assistant-core.test.js`: focused tests for local answers and arithmetic.

Run the assistant tests with Node.js:

```sh
node --test assistant-core.test.js
```

No packages need to be installed.
