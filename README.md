# Acorn Ledger

Mobile-first receipt intake web app for K-pop artist business expenses.

## What it does
- Paste OCR text and parse one or many receipts.
- Upload multiple receipt files at once.
- Runs OCR locally on the server with Tesseract.js.
- Extracts Date, Category, Description, Amount.
- Shows a preview table with editable cells.
- Category is restricted to `category-list.json` values.
- Exports to Excel.
- Shares generated Excel through the browser share sheet when supported.
- Uploads Excel to Google Drive when env vars are configured.

## Run
```bash
npm install
npm test
npm start
```

Open `http://localhost:3000`

## Desktop app
This project can also be packaged as an installable desktop app so teammates can open it without running a dev server.

```bash
npm install
npm run build:mac
```

Current package scripts:
- `npm run desktop`: launch the Electron desktop app locally
- `npm run build:dir`: create an unpacked desktop app bundle in `dist/`
- `npm run build:mac`: create macOS desktop builds
- `npm run build:win`: create Windows installer targets

Notes:
- macOS builds can be created on macOS.
- Windows `.exe` builds are configured, but should ideally be built on a Windows machine for final team distribution.

## Mobile testing
The web app now supports PWA-style install for internal testing.

How to test on mobile:
- Open the app URL in Safari or Chrome on your phone.
- Use `Add to Home Screen`.
- Launch it from the home screen like an app.

For iPhone install readiness, run:
```bash
npm run audit:pwa
```

This checks:
- manifest + iOS Home Screen meta tags
- service worker route
- root `apple-touch-icon.png` route
- local install metadata needed for stable iPhone Home Screen launch

This does not require App Store or Play Store release.

## Share a mobile test URL
For quick internal mobile testing without app store release:

```bash
npm run share:mobile
```

What this does:
- starts the local app server
- creates a public temporary HTTPS URL
- prints a QR code in the terminal

If a bundled `cloudflared` binary is not present, the script falls back to `localtunnel`.

Then:
- open the URL on a phone
- Android: use the install prompt or browser menu to install
- iPhone: tap Share -> Add to Home Screen

Important:
- this URL is intended for testing and sharing, not permanent production hosting
- your computer must stay on while teammates are using the link

## Fixed always-on URL
For a stable team URL, deploy the app to a Node hosting service such as Render.

This repo already includes `render.yaml`, so the easiest path is:
- push this project to GitHub
- create a new Render Web Service from the repo
- Render will use `render.yaml` automatically
- keep the service on a paid instance type so it does not spin down on idle

Important:
- a fixed always-on URL requires an external hosting account
- temporary tunnels are useful for testing, but they are not permanent
- if you want the app to stay awake for teammates, use a paid always-on plan

### Recommended Render setup
- service type: `Web Service`
- runtime: `node`
- instance type: `starter`
- health check path: `/`
- environment: `NODE_ENV=production`
- Node version: `20`

### Stable iPhone install flow
1. Deploy the app to Render and wait for the first deploy to finish.
2. Open the Render `https://...onrender.com` URL on an iPhone in Safari.
3. Confirm the app loads cleanly and the PWA audit has already passed locally with `npm run audit:pwa`.
4. In Safari, tap `Share -> Add to Home Screen`.
5. Launch it from the home screen and confirm it opens in standalone mode.

### Before going live
- If you use Google Drive export, add the production Render URL to your Google OAuth redirect settings.
- Keep using `npm run audit:pwa` before deploys when you change icons, manifest, or service worker behavior.

## Google Drive env
Create `.env` with:
```bash
PORT=3000
GOOGLE_CLIENT_EMAIL=your-service-account@project.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
GOOGLE_DRIVE_FOLDER_ID=your-folder-id
```

## Notes
- TXT files are treated as pre-OCR text.
- Image files are OCR processed.
- For app expansion later, the current frontend is already mobile-first and centered around a floating photo button.
