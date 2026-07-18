(function () {
  const CONFIG = {
    initTimeoutMs: 45000,
    recognizeTimeoutMs: 45000,
    earlyExitScore: 72,
    earlyExitTextLength: 48,
    maxCanvasEdge: 2200,
    thumbnailEdge: 900
  };

  let workerPromise = null;
  let warmupPromise = null;

  function log() {
    console.log('[acorn:browser-ocr]', ...arguments);
  }

  function isSupported() {
    return Boolean(
      window.Tesseract
      && typeof window.Tesseract.createWorker === 'function'
      && typeof window.Worker !== 'undefined'
      && typeof window.URL !== 'undefined'
      && typeof document !== 'undefined'
    );
  }

  function withTimeout(promise, ms, label) {
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        reject(new Error(`${label} timed out after ${ms} ms`));
      }, ms);

      promise.then(
        (value) => {
          window.clearTimeout(timer);
          resolve(value);
        },
        (error) => {
          window.clearTimeout(timer);
          reject(error);
        }
      );
    });
  }

  async function createWorker() {
    const worker = await withTimeout(
      window.Tesseract.createWorker('eng', 1, {
        workerPath: '/vendor/tesseract/worker.min.js',
        langPath: '/tessdata',
        corePath: '/vendor/tesseract-core',
        cachePath: 'acorn-browser-ocr-eng-v1',
        gzip: true,
        logger: () => {},
        errorHandler: (error) => console.error('[acorn:browser-ocr:worker]', error)
      }),
      CONFIG.initTimeoutMs,
      'Browser OCR worker startup'
    );

    await worker.setParameters({
      tessedit_pageseg_mode: '6',
      preserve_interword_spaces: '1',
      user_defined_dpi: '300'
    });

    return worker;
  }

  async function getWorker() {
    if (!isSupported()) {
      throw new Error('Browser OCR is not supported on this device.');
    }

    if (!workerPromise) {
      workerPromise = createWorker().catch((error) => {
        workerPromise = null;
        throw error;
      });
    }

    return workerPromise;
  }

  async function resetWorker() {
    if (!workerPromise) return;
    try {
      const worker = await workerPromise;
      await worker.terminate();
    } catch {
      // Ignore termination errors.
    } finally {
      workerPromise = null;
      warmupPromise = null;
    }
  }

  function fileLooksLikeImage(file) {
    return Boolean(
      file
      && (String(file.type || '').startsWith('image/')
        || /\.(png|jpe?g|webp|bmp|gif|heic|heif)$/i.test(String(file.name || '')))
    );
  }

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const objectUrl = window.URL.createObjectURL(file);
      const image = new Image();

      image.onload = () => {
        window.URL.revokeObjectURL(objectUrl);
        resolve(image);
      };

      image.onerror = () => {
        window.URL.revokeObjectURL(objectUrl);
        reject(new Error('The image could not be opened in the browser OCR path.'));
      };

      image.src = objectUrl;
    });
  }

  function makeCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  function drawScaledCanvas(image, maxEdge) {
    const naturalWidth = image.naturalWidth || image.width;
    const naturalHeight = image.naturalHeight || image.height;
    const largestEdge = Math.max(naturalWidth, naturalHeight, 1);

    let scale = largestEdge < 1200 ? 2 : 1.35;
    if (largestEdge * scale > maxEdge) {
      scale = maxEdge / largestEdge;
    }

    const width = Math.max(1, Math.round(naturalWidth * scale));
    const height = Math.max(1, Math.round(naturalHeight * scale));
    const canvas = makeCanvas(width, height);
    const context = canvas.getContext('2d', { willReadFrequently: true });

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, width, height);

    return canvas;
  }

  function cloneCanvas(source) {
    const clone = makeCanvas(source.width, source.height);
    const context = clone.getContext('2d', { willReadFrequently: true });
    context.drawImage(source, 0, 0);
    return clone;
  }

  function applyContrast(canvas, amount) {
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    const factor = (259 * (amount + 255)) / (255 * (259 - amount));

    for (let index = 0; index < data.length; index += 4) {
      const luminance = (data[index] * 0.299) + (data[index + 1] * 0.587) + (data[index + 2] * 0.114);
      const adjusted = Math.max(0, Math.min(255, factor * (luminance - 128) + 128));
      data[index] = adjusted;
      data[index + 1] = adjusted;
      data[index + 2] = adjusted;
    }

    context.putImageData(imageData, 0, 0);
    return canvas;
  }

  function applyThreshold(canvas, threshold) {
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    for (let index = 0; index < data.length; index += 4) {
      const luminance = (data[index] * 0.299) + (data[index + 1] * 0.587) + (data[index + 2] * 0.114);
      const value = luminance > threshold ? 255 : 0;
      data[index] = value;
      data[index + 1] = value;
      data[index + 2] = value;
    }

    context.putImageData(imageData, 0, 0);
    return canvas;
  }

  function buildVariants(image) {
    const base = drawScaledCanvas(image, CONFIG.maxCanvasEdge);
    const enhanced = applyContrast(cloneCanvas(base), 34);
    const threshold = applyThreshold(cloneCanvas(enhanced), 182);

    return [
      { name: 'base', canvas: base },
      { name: 'enhanced', canvas: enhanced },
      { name: 'threshold', canvas: threshold }
    ];
  }

  function cleanupText(text) {
    return String(text || '')
      .replace(/\r/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function scoreText(text, confidence) {
    const cleaned = cleanupText(text);
    if (!cleaned) return 0;

    const compact = cleaned.replace(/\s+/g, ' ').trim();
    const lineCount = cleaned.split('\n').map((line) => line.trim()).filter(Boolean).length;
    const weirdChars = (compact.match(/[^A-Za-z0-9\s$.,:/&()'%-]/g) || []).length;

    let score = Math.min(compact.length, 60);
    score += Math.min(lineCount, 12);
    score += /\b(receipt|transaction|date|subtotal|tax|total|amount|balance|visa|auth)\b/i.test(compact) ? 16 : 0;
    score += /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)\b/i.test(compact) ? 8 : 0;
    score += /\b\d{4}[\/.-]\d{1,2}[\/.-]\d{1,2}\b/.test(compact) ? 8 : 0;
    score += /\$?\s*\d+(?:[.,]\d{2})\b/.test(compact) ? 10 : 0;
    score += Math.max(0, Math.min(20, Number(confidence || 0) / 5));
    score -= Math.min(18, weirdChars * 1.5);
    if (compact.length < 20) score -= 12;

    return Math.max(0, Math.round(score));
  }

  async function recognizeVariant(variant) {
    const worker = await getWorker();
    const result = await withTimeout(
      worker.recognize(variant.canvas),
      CONFIG.recognizeTimeoutMs,
      `Browser OCR ${variant.name}`
    );

    const text = cleanupText(result && result.data && result.data.text);
    const confidence = Number(result && result.data && result.data.confidence) || 0;
    const score = scoreText(text, confidence);

    return {
      text,
      confidence,
      score,
      variant: variant.name
    };
  }

  async function createThumbnailFromImage(image) {
    const canvas = drawScaledCanvas(image, CONFIG.thumbnailEdge);
    return canvas.toDataURL('image/jpeg', 0.82);
  }

  async function createThumbnailDataUrl(file) {
    if (!fileLooksLikeImage(file)) return null;
    const image = await loadImage(file);
    return createThumbnailFromImage(image);
  }

  async function warmup() {
    if (!isSupported()) return false;

    if (!warmupPromise) {
      warmupPromise = getWorker()
        .then(() => {
          log('ready');
          return true;
        })
        .catch((error) => {
          warmupPromise = null;
          throw error;
        });
    }

    return warmupPromise;
  }

  async function recognizeFile(file) {
    if (!fileLooksLikeImage(file)) {
      throw new Error('This file type is not supported by the browser OCR path.');
    }

    const image = await loadImage(file);
    const thumbnail = await createThumbnailFromImage(image);
    const variants = buildVariants(image);
    let best = null;
    let lastError = null;

    for (const variant of variants) {
      try {
        const candidate = await recognizeVariant(variant);

        if (!best || candidate.score > best.score) {
          best = candidate;
        }

        if (candidate.score >= CONFIG.earlyExitScore && candidate.text.length >= CONFIG.earlyExitTextLength) {
          break;
        }
      } catch (error) {
        lastError = error;
        if (!best) {
          await resetWorker();
        }
      }
    }

    if (!best || !best.text) {
      throw lastError || new Error('Browser OCR could not read text from this image.');
    }

    return {
      text: best.text,
      score: best.score,
      confidence: best.confidence,
      variant: best.variant,
      thumbnail
    };
  }

  window.AcornBrowserOCR = {
    createThumbnailDataUrl,
    isSupported,
    recognizeFile,
    resetWorker,
    warmup
  };
})();
