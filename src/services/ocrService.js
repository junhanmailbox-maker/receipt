const fs = require('fs');
const os = require('os');
const path = require('path');
const sharp = require('sharp');
const { createWorker } = require('tesseract.js');
const { ensureDir, getTessdataPath, getTesseractCachePath } = require('../config/appPaths');

const langPath = getTessdataPath();
const cachePath = getTesseractCachePath();
const preprocessDir = ensureDir(path.join(os.tmpdir(), 'acorn-ledger', 'ocr-preprocessed'));

let workerPromise = null;

// Bound each stage so one bad file or a slow shared host does not hang forever.
const OCR_INIT_TIMEOUT_MS = Number(process.env.OCR_INIT_TIMEOUT_MS) || 45000;
const OCR_PREPROCESS_TIMEOUT_MS = Number(process.env.OCR_PREPROCESS_TIMEOUT_MS) || 25000;
const OCR_RECOGNIZE_TIMEOUT_MS = Number(process.env.OCR_RECOGNIZE_TIMEOUT_MS) || 45000;
const OCR_EARLY_EXIT_SCORE = Number(process.env.OCR_EARLY_EXIT_SCORE) || 72;
const OCR_EARLY_EXIT_TEXT_LENGTH = Number(process.env.OCR_EARLY_EXIT_TEXT_LENGTH) || 48;

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  return Promise.race([Promise.resolve(promise), timeout]).finally(() => clearTimeout(timer));
}

function resetWorker() {
  const current = workerPromise;
  workerPromise = null;
  if (current) {
    Promise.resolve(current)
      .then((worker) => worker.terminate())
      .catch(() => {});
  }
}

// One shared worker, one OCR job at a time.
let ocrChain = Promise.resolve();
function enqueueOcr(task) {
  const run = ocrChain.then(task, task);
  ocrChain = run.then(() => {}, () => {});
  return run;
}

function ensureLanguageData() {
  const trainedDataPath = path.join(langPath, 'eng.traineddata.gz');
  if (!fs.existsSync(trainedDataPath)) {
    throw new Error(`Missing OCR language data at ${trainedDataPath}`);
  }
}

function getWorker() {
  ensureLanguageData();
  if (!workerPromise) {
    workerPromise = withTimeout(
      createWorker('eng', 1, { langPath, cachePath, gzip: true, logger: () => {} }),
      OCR_INIT_TIMEOUT_MS,
      'OCR worker init'
    ).catch((error) => {
      workerPromise = null;
      throw error;
    });
  }
  return workerPromise;
}

function scoreOcrResult(data = {}) {
  const text = String(data.text || '').trim();
  const confidence = Number.isFinite(data.confidence) ? data.confidence : 0;
  const lineCount = text.split('\n').filter((line) => line.trim()).length;
  const hasMoneyLikeText = /\d+[.,]\d{2}/.test(text) ? 4 : 0;
  const hasDateLikeText = /\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)/i.test(text) ? 4 : 0;
  const textBonus = Math.min(text.length / 90, 8);
  const structureBonus = Math.min(lineCount, 12) * 0.35;
  return confidence + textBonus + structureBonus + hasMoneyLikeText + hasDateLikeText;
}

async function writeVariant(inputPath, suffix, transform) {
  const outputPath = path.join(
    preprocessDir,
    `${path.basename(inputPath, path.extname(inputPath))}-${Date.now()}-${suffix}.png`
  );

  await transform.toFile(outputPath);
  return outputPath;
}

async function createPreprocessedVariants(filePath) {
  const metadata = await sharp(filePath, { limitInputPixels: false }).metadata();
  const maxDimension = Math.max(metadata.width || 0, metadata.height || 0);
  const targetSize = Math.max(1800, Math.min(2600, maxDimension || 1800));

  const basePipeline = () => sharp(filePath, { limitInputPixels: false })
    .rotate()
    .resize({
      width: targetSize,
      height: targetSize,
      fit: 'inside',
      withoutEnlargement: false
    })
    .flatten({ background: '#ffffff' })
    .grayscale()
    .normalise()
    .sharpen({ sigma: 1.1, m1: 1, m2: 2, x1: 2, y2: 10, y3: 20 });

  const enhancedPath = await writeVariant(
    filePath,
    'enhanced',
    basePipeline().linear(1.08, -8).png({ compressionLevel: 0 })
  );

  const contrastPath = await writeVariant(
    filePath,
    'contrast',
    basePipeline().linear(1.18, -18).threshold(168).png({ compressionLevel: 0 })
  );

  return [enhancedPath, contrastPath];
}

function shouldEarlyExit(result) {
  return result.score >= OCR_EARLY_EXIT_SCORE && result.text.trim().length >= OCR_EARLY_EXIT_TEXT_LENGTH;
}

async function recognizeBestText(worker, candidates) {
  const results = [];
  let currentWorker = worker;
  let firstError = null;

  for (const candidate of candidates) {
    let result;
    try {
      result = await withTimeout(
        currentWorker.recognize(candidate.path),
        OCR_RECOGNIZE_TIMEOUT_MS,
        `OCR recognize (${candidate.label})`
      );
    } catch (error) {
      if (!firstError) firstError = error;

      // On small free hosts, a slow fallback variant can time out after an
      // earlier variant already produced usable OCR. Keep the best successful
      // result instead of failing the entire receipt.
      if (results.length) {
        break;
      }

      resetWorker();
      try {
        currentWorker = await getWorker();
      } catch {
        throw error;
      }
      continue;
    }

    const recognized = {
      label: candidate.label,
      path: candidate.path,
      text: result.data.text || '',
      confidence: result.data.confidence || 0,
      score: scoreOcrResult(result.data)
    };

    results.push(recognized);

    // A strong enough result does not need slower fallback passes.
    if (shouldEarlyExit(recognized)) {
      break;
    }
  }

  if (!results.length) {
    throw firstError || new Error('OCR failed.');
  }

  results.sort((a, b) => b.score - a.score || b.confidence - a.confidence || b.text.length - a.text.length);
  return results[0].text || '';
}

async function runOcr(filePath) {
  let worker;
  try {
    worker = await getWorker();
  } catch (error) {
    resetWorker();
    throw new Error(`OCR engine failed to start: ${error.message}`);
  }

  const generatedVariants = await withTimeout(
    createPreprocessedVariants(filePath),
    OCR_PREPROCESS_TIMEOUT_MS,
    'OCR image preprocessing'
  );

  const candidates = [
    { label: 'original', path: filePath },
    ...generatedVariants.map((variantPath, index) => ({
      label: index === 0 ? 'enhanced' : 'contrast',
      path: variantPath
    }))
  ];

  try {
    return await recognizeBestText(worker, candidates);
  } finally {
    await Promise.all(
      generatedVariants.map(async (variantPath) => {
        try {
          await fs.promises.unlink(variantPath);
        } catch {
          // Ignore cleanup failures in temp preprocessing files.
        }
      })
    );
  }
}

function ocrFile(filePath) {
  return enqueueOcr(() => runOcr(filePath));
}

module.exports = { ocrFile };
