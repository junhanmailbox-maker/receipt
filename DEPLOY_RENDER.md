# Render Deployment Checklist

This project is prepared for an always-on HTTPS deployment on Render.

## 1. Preflight

Run these locally before deploy:

```bash
npm test
npm run audit:pwa
npm run audit:deploy
```

Expected result:
- parser tests pass
- PWA audit passes
- deploy audit passes

## 2. Create the Render service

Use the GitHub repo already pushed for this project and create a Render `Web Service`.

This repo includes `render.yaml`, so Render should pick up:
- `plan: starter`
- `buildCommand: npm install`
- `startCommand: npm start`
- `healthCheckPath: /healthz`
- `NODE_ENV=production`
- `NODE_VERSION=20`

## 3. Recommended runtime settings

Recommended:
- instance type: `starter`
- auto deploy: on
- health check path: `/healthz`
- shutdown delay: `60` seconds

Optional runtime env:
- `OCR_INIT_TIMEOUT_MS`
- `OCR_PREPROCESS_TIMEOUT_MS`
- `OCR_RECOGNIZE_TIMEOUT_MS`

## 4. Google Drive on Render

The Google Drive connection is stored in files:
- `oauth-client.json`
- `drive-token.json`

By default, Render web services use ephemeral filesystem storage. That means the Drive connection can disappear after a restart or deploy unless you store those files on a persistent disk.

Recommended if you need Drive in production:
1. Add a persistent disk in Render.
2. Mount it somewhere like `/var/data/acorn-ledger`.
3. Set `CREDENTIALS_DIR=/var/data/acorn-ledger/credentials`.
4. Place `oauth-client.json` in that directory.
5. After first deploy, connect Google Drive once from the app.

If Drive export is not needed yet, you can ignore this and keep the rest of the app live.

## 5. First production checks

After deploy:
1. Open `https://<your-service>.onrender.com/healthz`
2. Confirm it returns JSON with `"ok": true`
3. Open the main app URL
4. Upload one test receipt
5. Confirm OCR returns date, amount, and merchant fields

## 6. iPhone install test

Use Safari on iPhone:
1. Open the Render HTTPS URL
2. Wait for the first load to finish fully
3. Tap `Share -> Add to Home Screen`
4. Launch from the home screen
5. Confirm it opens without Safari browser chrome
6. Test one upload flow end-to-end

## 7. If install feels stale after a deploy

Because this is a PWA, cached files can survive between releases.

Use this recovery flow:
1. Open the live URL in Safari
2. Refresh once
3. If needed, remove the Home Screen app
4. Re-add it from Safari

The service worker version is tracked in `src/public/service-worker.js`.
