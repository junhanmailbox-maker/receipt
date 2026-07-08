const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const { parseReceiptText } = require('../utils/parser');
const { workbookBuffer, workbookWithThumbnailsBuffer } = require('../services/exportService');
const drive = require('../services/driveService');
const { ocrFile } = require('../services/ocrService');
const { makeThumbnailDataUrl } = require('../services/thumbnailService');
const categories = require('../data/category-list.json');
const businessPurposes = require('../data/business-purposes.json');
const { getUploadTempPath } = require('../config/appPaths');

const router = express.Router();
const upload = multer({ dest: getUploadTempPath() });

function decodeUploadName(name = '') {
  try {
    return Buffer.from(name, 'latin1').toString('utf8');
  } catch {
    return name;
  }
}

router.get('/categories', (req, res) => {
  res.json(categories);
});

router.get('/business-purposes', (req, res) => {
  res.json(businessPurposes);
});

router.post('/parse-files', upload.array('receipts', 30), async (req, res) => {
  const files = req.files || [];
  const results = [];

  // Each file is isolated: one bad image (OCR/parse failure) no longer takes
  // down the whole batch. Failures come back as { ok:false, stage, error } so
  // the client can show a per-receipt error state with a retry option.
  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    const originalName = decodeUploadName(file.originalname || '');
    const ext = path.extname(originalName).toLowerCase();
    let stage = 'read';

    try {
      let text = '';
      let thumbnail = null;
      if (ext === '.txt') {
        text = fs.readFileSync(file.path, 'utf8');
      } else {
        stage = 'ocr';
        text = await ocrFile(file.path);
        // Compressed thumbnail for the optional "Export with thumbnails" path.
        // Generated here while the uploaded file still exists (unlinked below).
        thumbnail = await makeThumbnailDataUrl(file.path);
      }

      stage = 'parse';
      results.push({
        count: index + 1,
        ok: true,
        ...parseReceiptText(text, originalName),
        thumbnail
      });
    } catch (error) {
      console.error(`[api:parse-files] "${originalName}" failed at stage "${stage}":`, error);
      results.push({
        count: index + 1,
        ok: false,
        stage,
        error: error.message || 'Failed to process file.',
        sourceName: originalName
      });
    } finally {
      try {
        fs.unlinkSync(file.path);
      } catch {
        // Temp file may already be gone; nothing to clean up.
      }
    }
  }

  res.json({ results });
});

router.post('/export/xlsx', express.json({ limit: '5mb' }), (req, res) => {
  const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
  const buffer = workbookBuffer(rows);
  res.setHeader('Content-Disposition', 'attachment; filename="receipts.xlsx"');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buffer);
});

// Same as /export/xlsx but embeds each row's compressed thumbnail in a
// "Receipt Image" column. Higher body limit because rows carry base64 thumbs.
router.post('/export/xlsx-thumbnails', express.json({ limit: '50mb' }), async (req, res) => {
  try {
    const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    const buffer = await workbookWithThumbnailsBuffer(rows);
    res.setHeader('Content-Disposition', 'attachment; filename="receipts-with-images.xlsx"');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);
  } catch (error) {
    console.error('[api:export/xlsx-thumbnails] failed:', error);
    res.status(500).json({ error: error.message || 'Failed to build Excel with thumbnails.' });
  }
});

function driveRedirectUri(req) {
  return `${req.protocol}://${req.get('host')}/api/drive/callback`;
}

// Is a Drive account already connected on this server?
router.get('/drive/status', (req, res) => {
  res.json({ connected: drive.isConnected() });
});

// Kick off the Google login/consent popup.
router.get('/drive/auth', (req, res) => {
  try {
    res.redirect(drive.getAuthUrl(driveRedirectUri(req)));
  } catch (error) {
    res.status(500).type('html').send(
      `<!doctype html><meta charset="utf-8"><body style="font-family:sans-serif;padding:2rem">
       <h2>Google Drive setup needed</h2><p>${String(error.message).replace(/</g, '&lt;')}</p></body>`
    );
  }
});

// Google redirects back here with a code; exchange it and store the token.
router.get('/drive/callback', async (req, res) => {
  try {
    if (req.query.error) throw new Error(String(req.query.error));
    await drive.exchangeCode(req.query.code, driveRedirectUri(req));
    res.type('html').send(
      `<!doctype html><meta charset="utf-8"><body style="font-family:sans-serif;padding:2rem">
       <h2>✅ Google Drive connected</h2><p>You can close this window.</p>
       <script>try{window.opener&&window.opener.postMessage({type:'drive-connected'},window.location.origin)}catch(e){}setTimeout(function(){window.close()},800)</script></body>`
    );
  } catch (error) {
    console.error('[api:drive/callback] failed:', error);
    res.status(500).type('html').send(
      `<!doctype html><meta charset="utf-8"><body style="font-family:sans-serif;padding:2rem">
       <h2>Connection failed</h2><p>${String(error.message).replace(/</g, '&lt;')}</p></body>`
    );
  }
});

router.post('/drive/upload', express.json({ limit: '5mb' }), async (req, res) => {
  try {
    const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    const buffer = workbookBuffer(rows);
    const data = await drive.uploadBufferToDrive({
      buffer,
      filename: `receipts-${Date.now()}.xlsx`,
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    res.json({ file: data });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Drive upload failed.' });
  }
});

module.exports = router;
