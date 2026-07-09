# Acorn Ledger — Product Requirements Document (PHASE 1)

> **Status:** Phase 1 = "as currently built." This documents what actually
> exists today. Phase 2 will be delivered as a separate updated PRD; the
> **§12 Phase 2 — Review Points & Open Questions** at the end is the working
> list to iterate on.
> **Last updated:** 2026-07-09 · **App name:** Acorn Ledger (`kpop-receipt-ledger`)

---

## 1. Summary
Acorn Ledger is a **mobile-first receipt OCR expense app** for a personal LLC /
K-pop artist business. A user uploads or photographs receipts; the app reads
them with **on-server OCR**, extracts the key fields, lets the user review/edit,
auto-suggests a tax-friendly **Business Purpose**, and exports a clean Excel
sheet (optionally with receipt thumbnails).

## 2. Problem
Manually logging business expenses from paper/photo receipts is slow and
error-prone. Existing tools are heavy or don't fit an artist/LLC's expense
categories. The owner wants a lightweight, self-hosted, "use it like an app"
tool that turns receipt photos into an export-ready expense sheet in seconds.

## 3. Goals (Phase 1)
- Turn receipt images into structured rows (date, category, description, amount).
- Make review/correction fast on mobile.
- Produce an **Excel export** suitable for bookkeeping, with an optional
  **Business Purpose** column and optional **thumbnails**.
- Run "like an app": installable **PWA** (iPhone) and **desktop app** (macOS via
  Electron; Windows buildable).
- Keep it lightweight and reliable (no accidental breakage over time).

## 4. Non-Goals (Phase 1)
- No accounting/ledger integrations (QuickBooks, etc.).
- No multi-user accounts / authentication (single-user tool).
- No persistent database — receipts live in the browser session only.
- No multi-language OCR (English only).
- No App Store distribution.
- Google Drive upload is wired but **not activated**.

## 5. Target User
Single owner-operator (personal LLC / K-pop artist business). Non-technical
day-to-day usage; technical setup done with an assistant.

## 6. Platforms
- **PWA (primary):** Express server serves a static PWA; installable on iPhone
  via Safari → Add to Home Screen. Runs on any modern browser.
- **macOS desktop:** Electron app (`.dmg`, arm64 built; universal buildable).
  Self-contained — bundles server + OCR, works offline.
- **Windows desktop:** buildable via `npm run build:win` (on Windows). Not built yet.

## 7. Functional Requirements (implemented in Phase 1)

### 7.1 Receipt input
- Upload **multiple image files** (up to 30) via file picker.
- **Camera capture** (mobile) via a floating camera button; supports "take
  another" prompt.
- **.txt** files accepted (parsed directly, no OCR).
- Selected files shown as a review list before parsing.

### 7.2 OCR (local, server-side) — `src/services/ocrService.js`
- Engine: **tesseract.js** (English model, `tessdata/eng.traineddata.gz`).
- Preprocessing with **sharp**: auto-rotate, resize, grayscale, normalize,
  sharpen; produces 2 variants (enhanced, contrast) + original.
- **Best-of scoring**: runs all candidates, scores by confidence + money/date
  presence + structure, keeps the best text.
- **Hardening**: init / preprocess / recognize **timeouts** (env-tunable),
  **single-flight queue** (one job at a time), **worker recycle** on timeout.
- **Per-file isolation**: one bad image fails as `{ ok:false, stage, error }`
  without breaking the batch. Entry point: `POST /api/parse-files`.

### 7.3 Parsing — `src/utils/parser.js`
- **Date**: many formats (`YYYY-MM-DD`, `MM/DD/YYYY`, `Mar 5, 2026`, `5 Mar 2026`)
  → normalized to ISO; context-scored (prefers "date/issued/txn" lines).
- **Amount**: money patterns scored by "total/amount due" hints, penalizing
  tax/subtotal/tip; commas stripped as thousands separators.
- **Description**: first merchant-like line.
- **Category**: keyword inference (`src/utils/categories.js`).

### 7.4 Categories — `src/data/category-list.json`
- **33 categories** (32 + `Uncategorized`), grouped A–I + Misc.
- Served at `GET /api/categories`; shown as a dropdown per receipt.

### 7.5 Business Purpose — `src/data/business-purposes.json`
- **Single-source map**: category → default business-purpose sentence (33 entries).
- Served at `GET /api/business-purposes`.
- **Auto-filled** from the detected category on parse; on category change it
  updates **only if the user hasn't hand-edited it**. Fully editable.
- **Server fallback**: on export, a blank Business Purpose is filled from the map.

### 7.6 Review UI — `src/public/app.js`, `index.html`, `styles.css`
- Editable receipt cards: description, amount, date, category, Business Purpose.
- Status badge per card: **Ready / Review / Error**.
- Raw OCR text preview + image preview; **Reset to OCR** per card.
- **Error/empty states** with stage-specific messages + **Retry** + console logs
  (`[acorn:...]`).

### 7.7 Excel export — `src/services/exportService.js`
- **Export Excel** (text-only, SheetJS): columns
  `Count | Date | Category | Description | Business Purpose | Amount`.
- **Export with images** (ExcelJS): same columns **+ `Receipt Image`** with a
  compressed thumbnail (sharp, ~300px / q60) embedded per row.
  Endpoint: `POST /api/export/xlsx-thumbnails`. Text-only path unchanged.

### 7.8 Google Drive (wired, NOT active)
- In-app OAuth flow coded (`/api/drive/status|auth|callback|upload`,
  `driveService.js`). **Not configured** (needs `credentials/oauth-client.json`
  + one-time login). Button shows "not connected" — expected, harmless.

### 7.9 PWA / update stability — `src/public/service-worker.js`
- Manifest + service worker. **HTML network-first**, **static assets
  stale-while-revalidate**, **`/api/*` never cached**, **controlled update prompt**
  ("new version → reload"). Cache invalidation via `CACHE_VERSION` (bump per release).

### 7.10 Removed in Phase 1 (by owner)
- PWA "install" card, "Share" button, manual OCR-paste (and their dead code/CSS
  + the `/api/parse-text` route).

## 8. Non-Functional Requirements
- **Reliability:** OCR can't hang a request (timeouts/queue); PWA can't get stuck
  on stale code (network-first HTML + cache versioning).
- **Lightweight:** deployable repo ~7 MB (node_modules/build caches excluded).
- **Cross-platform:** path-safe code (`path.join`/`os.tmpdir`); Linux deploy target.
- **Privacy:** images processed server-side and **deleted after OCR**; no DB; rows
  are session-only. No secrets committed.
- **OCR:** English only; accuracy depends on photo quality.

## 9. Architecture & Stack
- **Backend:** Node.js + Express (`src/server.js`, routes in `src/routes/api.js`).
- **OCR/image:** tesseract.js + sharp. **Export:** xlsx (SheetJS) + exceljs.
- **Uploads:** multer. **Drive:** googleapis (OAuth). **Config:** dotenv.
- **Frontend:** vanilla JS PWA (no framework/bundler) in `src/public/`.
- **Desktop:** Electron + electron-builder (`electron/`, `build/` icons).
- **No build step** for the web app — `npm start` runs the server directly.

## 10. Data Model (session, in-memory)
Receipt row:
```
{ date, category, description, amount, businessPurpose,
  rawText, sourceName, thumbnail,          // success rows
  ok:false, stage, error }                 // failed rows
```
Reference data: `category-list.json` (33), `business-purposes.json` (33).
**No persistence** — rows/images are lost on reload.

## 11. Known Limitations (Phase 1)
- **Session-only data** — reload loses receipts and images (no DB/IndexedDB).
- **English OCR only**; accuracy varies with photo quality.
- **Embedded Excel images** render in Excel/Numbers but often **not in Google Sheets**.
- **Memory:** very large photos can strain small (512 MB) free-tier hosts.
- **Distribution:** Mac app is **unsigned** (Gatekeeper right-click-to-open); no
  stable hosted URL yet.
- **Google Drive** not connected.

## 12. Phase 2 — Review Points & Open Questions (working list)
> Use this in Phase 2 to decide what to add. (Owner will provide an updated PRD.)

**Persistence & data**
- [ ] Persist receipts across sessions? (IndexedDB client-side vs a real DB)
- [ ] Persist/store original receipt images? (enables re-export, click-to-enlarge)
- [ ] Edit/delete/reorder receipts; multi-session history?

**Deployment & access**
- [ ] Stable hosted URL — which host? (Railway direct / Render+GitLab / Fly / Docker)
- [ ] Auth needed if hosted publicly? (currently open, single-user)

**OCR & parsing quality**
- [ ] Multi-language OCR (e.g., Korean receipts)?
- [ ] Accuracy improvements; handle multi-item / itemized receipts; currency other than USD?
- [ ] Confidence surfacing / "needs review" flags?

**Export**
- [ ] Bigger / clickable receipt images in Excel? (needs image hosting for links)
- [ ] Extra columns (tax, tip, payment method, vendor)? CSV/Google Sheets-friendly export?

**Google Drive / integrations**
- [ ] Finish Drive OAuth setup? Auto-upload exports? Other integrations?

**Distribution**
- [ ] macOS: Developer ID + notarize (clean open) vs Mac App Store?
- [ ] Windows desktop build; iPhone PWA vs native?

**Categories / Business Purpose**
- [ ] Editable category list & purpose sentences from the UI?
- [ ] Smarter category inference (beyond keyword map)?

---
*Phase 1 baseline. Nothing here changes behavior — it documents the current build.*
