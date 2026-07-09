# Acorn Ledger — Handoff (for Codex / any agent)

> Purpose: enough context to **connect this to Git and deploy** without breaking
> anything. You do NOT need any prior chat history — the code, `.gitignore`,
> and `render.yaml` are self-explanatory. Read this, then continue.

## What this app is
Personal LLC **receipt OCR web app**. Node.js + **Express** server that serves a
**PWA frontend** and does **server-side OCR**. NOT Vite/React/Next. **No build
step** — `npm start` runs the server. There is also an Electron desktop wrapper
(`electron/`, `build/` icons) that is **irrelevant to the web deploy**.

## Where things are
- Local **git repo**, branch `main`, working tree clean.
- **No git remote yet.** Tracked repo is ~**7 MB / ~50 files** (verified).
- The folder on disk is ~**860 MB**, but that is almost entirely `node_modules/`
  (normal, and NOT uploaded — the host runs `npm install`).

## Immediate goal
Get a **stable HTTPS URL**, then install on iPhone: Safari → Share → **Add to
Home Screen** (this is a PWA, so no App Store / native build needed).

## Deploy facts (read before choosing a host)
- `render.yaml` is present and correct: `runtime: node`, `buildCommand: npm install`,
  `startCommand: npm start`, `healthCheckPath: /`, Node 20, **`plan: free`**.
- App reads `PORT` env (falls back to 3000) and binds `0.0.0.0` — works on any host.
- **Render cannot deploy a local folder directly.** It needs a **Git host**
  (GitHub / GitLab / Bitbucket) **or a Docker image** from a registry. There is no
  folder/zip upload.
- Owner wants to **avoid a GitHub push**. So the real options are:
  1. **Railway (`railway up`) or Fly (`fly deploy`)** — deploy the local folder
     directly via CLI, no Git host. (True "no push"; not Render.)
  2. **GitLab / Bitbucket + Render** — still a push, but not to GitHub.
  3. **Docker image + Render** — build locally, push to Docker Hub, Render deploys
     the image. (No GitHub, but needs a Dockerfile + Docker + registry account.)
- **DECISION NEEDED:** confirm with the owner which path. Owner leaned toward
  "no GitHub, deploy directly" → **Railway is the closest fit.**

## Run locally
```
npm install
npm start        # http://localhost:3000  (PWA + API)
```

## Windows notes (the dev machine will be Windows)
- **The deployed app always runs on Linux** (Render/Railway/Fly), so production is
  unaffected by the dev OS. Windows only matters for local dev + running deploy CLIs.
- **Do NOT copy `node_modules` from macOS to Windows.** `sharp` ships OS-specific
  native binaries. Get the project via git (node_modules is gitignored) or copy the
  folder *without* it, then run **`npm install` fresh on Windows** — that fetches the
  correct Windows `sharp`. (`tesseract.js` is wasm → cross-platform, no issue.)
- Code is path-safe (`path.join` / `os.tmpdir`, no hardcoded POSIX paths) → no path
  breakage on Windows.
- `tools/cloudflared` is a **macOS** binary (gitignored, not transferred). `npm run
  share:mobile` (local phone-testing tunnel) won't run on Windows without a Windows
  cloudflared — but it's a dev-only tool, irrelevant to deploy.
- `npm install`, `npm start`, git, and the Railway/Fly CLIs behave the same on Windows.

## DO NOT break these (gotchas)
- **Keep the repo lightweight.** `.gitignore` already excludes: `node_modules/`,
  `dist/`, `.electron-cache/`, `.electron-builder-cache/`, `tools/` (cloudflared,
  ~36 MB), `tmp-uploads/`, `.tmp_pillow/`, `.env`, `credentials/`, `*.textClipping`,
  `.DS_Store`. **Never `git add` node_modules or build caches.** (A stray add of
  the electron cache once bloated `.git` to ~500 MB — be careful.)
- **`tessdata/eng.traineddata.gz` (~2.8 MB) MUST stay committed** — required for
  server OCR at runtime. It is intentionally NOT gitignored. Do not remove it.
- **Node ≥ 20** (`package.json` engines). Native/wasm deps (sharp, tesseract.js,
  exceljs) install cleanly on Linux hosts.
- **No secrets committed.** Google Drive OAuth is wired but **not configured**
  (needs `credentials/oauth-client.json` + a one-time login). The Drive button
  showing "not connected" is expected and harmless. `credentials/` is gitignored.
- **PWA updates:** bump `CACHE_VERSION` in `src/public/service-worker.js` on each
  release (currently `v7-2026-07-08`) so clients pick up changes; the SW shows a
  "new version" prompt and reloads. Hard-refresh locally to see changes.
- Memory note: hosts' free tiers are ~512 MB RAM; server OCR on very large phone
  photos can be tight (rarely). Not a blocker; tune `OCR_*`/`THUMB_*` envs if needed.

## Recent work (so you don't undo or duplicate it)
- **Removed** (by owner): PWA "install" card, "Share" button, manual OCR-paste —
  plus their dead code/CSS and the now-unused `/api/parse-text` route.
- **UI copy** updated (e.g. button "Read receipts", section "Review").
- **Business Purpose** column: category→sentence map in
  `src/data/business-purposes.json` (single source; served at
  `/api/business-purposes`; server fills a default on export; frontend autofills
  on parse and on category change if untouched).
- **OCR hardening** in `src/services/ocrService.js`: init/preprocess/recognize
  timeouts + single-flight queue + worker recycle on timeout (env-tunable:
  `OCR_INIT_TIMEOUT_MS`, `OCR_PREPROCESS_TIMEOUT_MS`, `OCR_RECOGNIZE_TIMEOUT_MS`).
- **PWA cache overhaul** in `service-worker.js`: HTML network-first, static
  stale-while-revalidate, `/api/*` never cached, controlled update prompt.
- **Thumbnail Excel export**: "Export with images" button → `/api/export/xlsx-thumbnails`
  → ExcelJS embeds compressed sharp thumbnails (300px / q60) in a "Receipt Image"
  column. `src/services/thumbnailService.js` builds them at parse time (base64 per
  row). The plain **"Export Excel" (text-only) path is unchanged** (SheetJS
  `workbookBuffer`). Keep the two export paths separate.

## File map (deploy-relevant)
- `src/server.js` — Express app + `startServer`
- `src/routes/api.js` — API: categories, business-purposes, parse-files,
  export/xlsx, export/xlsx-thumbnails, drive/* (OAuth, not configured)
- `src/services/` — `ocrService` (tesseract+sharp), `thumbnailService` (sharp),
  `exportService` (SheetJS text + ExcelJS thumbnails), `driveService` (OAuth)
- `src/utils/` — `parser.js` (receipt parsing), `categories.js` (inference)
- `src/public/` — PWA: `index.html`, `app.js`, `styles.css`, `service-worker.js`,
  `manifest.webmanifest`, `assets/`
- `src/data/` — `category-list.json`, `business-purposes.json`
- `tessdata/` — OCR language data (REQUIRED)
- `render.yaml`, `package.json`, `package-lock.json`
- Desktop-only, ignore for web deploy: `electron/`, `build/` icons, `scripts/share-mobile.js`

## Next steps (for you, Codex)
1. Confirm the deploy path with the owner (Railway direct / GitLab+Render / Docker+Render).
2. Deploy. Ensure only the tracked ~7 MB set goes up (respect `.gitignore`; do NOT
   add `node_modules` or caches).
3. Verify the live URL: `GET /` returns the app (200), `GET /api/categories` returns
   33 items. If you changed the frontend, bump `CACHE_VERSION`.
4. Give the owner the HTTPS URL → iPhone Safari → Share → Add to Home Screen.
5. (Optional / later) Google Drive OAuth setup; larger thumbnails; persist images
   so thumbnails could hyperlink to full-size.
