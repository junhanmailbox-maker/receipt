const splash = document.getElementById('splash');
const appShell = document.getElementById('appShell');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingText = document.getElementById('loadingText');
const parseFilesBtn = document.getElementById('parseFilesBtn');
const receiptFiles = document.getElementById('receiptFiles');
const uploadCountBadge = document.getElementById('uploadCountBadge');
const uploadSelectionCopy = document.getElementById('uploadSelectionCopy');
const uploadFileList = document.getElementById('uploadFileList');
const clearAllUploadsBtn = document.getElementById('clearAllUploadsBtn');
const cameraFab = document.querySelector('.camera-fab');
const takePhotoBtn = document.getElementById('takePhotoBtn');
const cameraCaptureInput = document.getElementById('cameraCaptureInput');
const statusToast = document.getElementById('statusToast');
const toastMessage = document.getElementById('toastMessage');
const toastActionBtn = document.getElementById('toastActionBtn');
const previewBody = document.getElementById('previewBody');
const previewCard = document.getElementById('previewCard');
const uploadSelection = document.getElementById('uploadSelection');
const uploadCard = document.getElementById('uploadCard');
const uploadZoneText = document.getElementById('uploadZoneText');
const exportBtn = document.getElementById('exportBtn');
const driveBtn = document.getElementById('driveBtn');
const clearSavedBtn = document.getElementById('clearSavedBtn');
const onboardingOverlay = document.getElementById('onboardingOverlay');
const onboardingStepChoose = document.getElementById('onboardingStepChoose');
const onboardingStepName = document.getElementById('onboardingStepName');
const characterGrid = document.getElementById('characterGrid');
const carouselPrev = document.getElementById('carouselPrev');
const carouselNext = document.getElementById('carouselNext');
const carouselDots = document.getElementById('carouselDots');
const carouselName = document.getElementById('carouselName');
const carouselDesc = document.getElementById('carouselDesc');
const carouselNextBtn = document.getElementById('carouselNextBtn');
const onboardingChosen = document.getElementById('onboardingChosen');
const characterNameInput = document.getElementById('characterNameInput');
const onboardingBackBtn = document.getElementById('onboardingBackBtn');
const onboardingFinishBtn = document.getElementById('onboardingFinishBtn');
const heroCharacterSlot = document.getElementById('heroCharacterSlot');
const heroCharacterImg = document.getElementById('heroCharacterImg');
const heroCopy = document.getElementById('heroCopy');
const editProfileBtn = document.getElementById('editProfileBtn');

let categories = [];
let businessPurposes = {};
let rows = [];
let selectedUploadFiles = [];
const uploadPreviewUrls = new Map();
let toastTimer = null;
let toastActionHandler = null;
const INSTALL_HINT_KEY = 'acorn-ios-install-hint-v1';
let lastParseAction = null; // remembered so the user can retry the last parse
let isProcessing = false;   // true while a parse request is in flight

// --- Phase 2-2: profile / onboarding state ---
const presets = window.AcornPresets || [];
const PRESET_VERSION = window.AcornPresetVersion || 1;
const profileStore = window.AcornProfile || null;
const DEFAULT_CHARACTER_IMAGE = '/assets/duck-fallback.svg';
let masterCategories = [];   // original category order (reordering derives from this)
let selectedPreset = null;   // currently highlighted preset during onboarding
let carouselIndex = 0;       // centered card in the onboarding carousel
let activeProfilePreset = null; // the saved profile's preset (drives purpose overrides)
const browserOcr = window.AcornBrowserOCR || null;
const receiptParser = window.AcornReceiptParser || null;

// Lightweight stage logging so failures are traceable in the browser console.
function log(stage, ...args) {
  console.log(`[acorn:${stage}]`, ...args);
}
function logError(stage, error) {
  console.error(`[acorn:${stage}]`, error);
}

// --- IndexedDB persistence (Phase 2-1) --------------------------------------
// Frontend-only. Persists SUCCESSFUL rows (incl _ocrOriginal), excludes _error.
// Degrades gracefully to session-only if IndexedDB is unavailable.
const storage = window.AcornStorage || null;
let storageWarned = false;
const saveTimers = new Map(); // id -> debounce timer for per-row saves

function newId() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  return `r-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function nowStamp() {
  return new Date().toISOString();
}

// Exact shape written to IndexedDB. Includes _ocrOriginal so "Reset to OCR"
// still works after refresh; excludes the UI-derived _error flag.
function toPersisted(row) {
  return {
    id: row.id,
    date: row.date || '',
    category: row.category || '',
    description: row.description || '',
    amount: row.amount || '',
    businessPurpose: row.businessPurpose || '',
    rawText: row.rawText || '',
    sourceName: row.sourceName || '',
    thumbnail: row.thumbnail || null,
    ok: row.ok !== false,
    createdAt: row.createdAt || nowStamp(),
    updatedAt: row.updatedAt || nowStamp(),
    _ocrOriginal: row._ocrOriginal || createOcrSnapshot(row)
  };
}

function warnStorageUnavailable() {
  if (storageWarned) return;
  storageWarned = true;
  log('storage', 'unavailable — running session-only');
  showToast('Local saving is unavailable. Receipts will stay only until this session ends.', { duration: 3600 });
}

// Persist all successful rows (failed / _error rows stay session-only).
function persistAllRows() {
  if (!storage) return;
  const toSave = rows.filter((row) => row && !row._error).map(toPersisted);
  if (!toSave.length) return;
  storage.saveReceipts(toSave).then((ok) => {
    if (ok === false && !storage.available) warnStorageUnavailable();
  });
}

// Debounced single-row save after edits.
function saveRowSoon(row) {
  if (!storage || !row || row._error || row.id == null) return;
  const existing = saveTimers.get(row.id);
  if (existing) clearTimeout(existing);
  const timer = setTimeout(() => {
    saveTimers.delete(row.id);
    row.updatedAt = nowStamp();
    storage.saveReceipt(toPersisted(row)).then((ok) => {
      if (ok === false && !storage.available) warnStorageUnavailable();
    });
  }, 400);
  saveTimers.set(row.id, timer);
}

// Restore saved receipts on app load (after categories are available so the
// category dropdown renders correctly).
async function restoreReceipts() {
  if (!storage) { warnStorageUnavailable(); return; }
  const ready = await storage.initReceiptStore();
  if (!ready || !storage.available) { warnStorageUnavailable(); return; }
  const saved = await storage.getAllReceipts();
  if (!saved.length) return;
  saved.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
  rows = saved.map((row) => ({
    ...row,
    _error: row.ok === false,                                   // re-derive (stored rows are all ok)
    _ocrOriginal: row._ocrOriginal || createOcrSnapshot(row)    // fallback for older saves
  }));
  renderRows();
  log('storage', `restored ${rows.length} receipt(s)`);
  showToast('Saved receipts restored.', { duration: 2400 });
}

// --- Service worker registration + controlled update flow -------------------
if ('serviceWorker' in navigator) {
  let updateTriggered = false;

  // Reload only after the USER accepts an update — ignores the first-install claim.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!updateTriggered) return;
    window.location.reload();
  });

  const offerUpdate = (worker) => {
    if (!worker) return;
    log('sw', 'update ready');
    showToast('새 버전이 준비됐어요.', {
      actionLabel: '새로고침',
      persistent: true,
      onAction: () => {
        updateTriggered = true;
        worker.postMessage({ type: 'SKIP_WAITING' });
      }
    });
  };

  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/service-worker.js');
      log('sw', 'registered');

      // An update may already be waiting from a previous visit.
      if (registration.waiting && navigator.serviceWorker.controller) {
        offerUpdate(registration.waiting);
      }

      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          // "installed" while a controller already exists === an update (not first install).
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            offerUpdate(newWorker);
          }
        });
      });

      // Catch updates during long-lived PWA sessions (phones keep the app open for days).
      const checkForUpdate = () => registration.update().catch(() => {});
      window.addEventListener('focus', checkForUpdate);
      setInterval(checkForUpdate, 60 * 60 * 1000);
    } catch (error) {
      logError('sw', error);
    }
  });
}


setTimeout(() => {
  splash.classList.add('hidden');
  appShell.classList.remove('hidden');
}, 1500);

async function safeParseJsonResponse(response, fallbackError = '서버 응답을 읽지 못했어요.') {
  const contentType = response.headers.get('content-type') || '';
  const text = await response.text();
  if (contentType.includes('application/json') && text) {
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(fallbackError);
    }
  }
  if (!response.ok) {
    if (response.status === 503) throw new Error('공유 링크가 만료되었거나 연결이 불안정해요. 새 링크로 다시 접속해 주세요.');
    if (response.status >= 500) throw new Error('서버에 일시적인 문제가 있어요. 잠시 후 다시 시도해 주세요.');
  }
  throw new Error(fallbackError);
}

async function init() {
  try {
    const response = await fetch('/data/category-list.json');
    categories = await safeParseJsonResponse(response, '카테고리를 불러오지 못했어요.');
    log('init', `loaded ${categories.length} categories`);
  } catch (error) {
    logError('init', error);
    categories = [];
    showToast('카테고리를 불러오지 못했어요. 네트워크를 확인해 주세요.', {
      actionLabel: '다시 시도',
      persistent: true,
      onAction: () => init()
    });
  }

  // Business-purpose defaults are non-fatal: without them autofill is skipped,
  // but the server still fills a default on export.
  try {
    const purposeRes = await fetch('/data/business-purposes.json');
    businessPurposes = await safeParseJsonResponse(purposeRes, '기본 사업 목적 문구를 불러오지 못했어요.');
    log('init', `loaded ${Object.keys(businessPurposes).length} business purposes`);
  } catch (error) {
    logError('init', error);
    businessPurposes = {};
  }

  // Phase 2-2: apply saved profile (reorder categories + personalize hero),
  // or show onboarding on first launch. Receipts restore independently below.
  masterCategories = categories.slice();
  const profile = profileStore ? profileStore.get() : null;
  if (profile) {
    applyProfile(profile);
  }

  await restoreReceipts();
  renderSelectedFiles();
  window.setTimeout(() => {
    if (!browserOcr || typeof browserOcr.isSupported !== 'function' || !browserOcr.isSupported()) return;
    browserOcr.warmup().catch((error) => logError('browser-ocr:warmup', error));
  }, 1200);
  window.setTimeout(maybeShowIosInstallHint, 700);

  if (!profile) {
    showOnboarding(false);
  }
}

// Profession-aware: use the active profile preset's override sentence for this
// category if it has one, otherwise fall back to the universal default.
function defaultBusinessPurpose(category) {
  const override = activeProfilePreset
    && activeProfilePreset.businessPurposes
    && activeProfilePreset.businessPurposes[category];
  return override || businessPurposes[category] || businessPurposes.Uncategorized || '';
}

// A purpose is "auto-generated" (safe to overwrite on category change) if it is
// blank, a universal default, or ANY profession's override sentence. This keeps
// manual edits sticky while letting profession defaults re-fill on category change.
function isKnownDefaultPurpose(text) {
  if (!text) return true;
  if (Object.values(businessPurposes).includes(text)) return true;
  return presets.some((p) => p.businessPurposes && Object.values(p.businessPurposes).includes(text));
}

// Overwrite the purpose only if it's blank or still a known default sentence
// (i.e. the user hasn't hand-edited it). Preserves manual edits on category change.
function maybeAutofillPurpose(index) {
  const row = rows[index];
  if (!row) return;
  const current = String(row.businessPurpose || '').trim();
  const untouched = isKnownDefaultPurpose(current);
  if (!untouched) return;
  row.businessPurpose = defaultBusinessPurpose(row.category);
  const card = previewBody.querySelector(`[data-card-index="${index}"]`);
  const input = card && card.querySelector('[data-field="businessPurpose"]');
  if (input) input.value = row.businessPurpose;
}

function showLoading(message) {
  loadingText.textContent = message;
  loadingOverlay.classList.remove('hidden');
  if (window.QuackLoader) window.QuackLoader.start();
}

function hideLoading() {
  if (window.QuackLoader) window.QuackLoader.stop();
  loadingOverlay.classList.add('hidden');
}

function triggerCameraFeedback() {
  cameraFab.classList.add('is-pressed');
  window.setTimeout(() => cameraFab.classList.remove('is-pressed'), 180);
  if (navigator.vibrate) {
    navigator.vibrate(18);
  }
}

function hideToast() {
  if (toastTimer) {
    window.clearTimeout(toastTimer);
    toastTimer = null;
  }
  if (toastActionHandler) {
    toastActionBtn.removeEventListener('click', toastActionHandler);
    toastActionHandler = null;
  }
  statusToast.classList.add('hidden');
  toastActionBtn.classList.add('hidden');
  toastActionBtn.textContent = '';
}

function showToast(message, options = {}) {
  const { actionLabel, onAction, duration = 2400, persistent = false } = options;

  hideToast();
  toastMessage.textContent = message;
  statusToast.classList.remove('hidden');

  if (actionLabel && typeof onAction === 'function') {
    toastActionBtn.textContent = actionLabel;
    toastActionBtn.classList.remove('hidden');
    toastActionHandler = () => {
      hideToast();
      onAction();
    };
    toastActionBtn.addEventListener('click', toastActionHandler);
  }

  if (!persistent) {
    toastTimer = window.setTimeout(() => {
      hideToast();
    }, duration);
  }
}

function isIosDevice() {
  const ua = window.navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua)
    || (ua.includes('Mac') && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1);
}

function isIosSafari() {
  const ua = window.navigator.userAgent || '';
  return isIosDevice() && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
}

function isStandaloneApp() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function maybeShowIosInstallHint() {
  if (!isIosSafari() || isStandaloneApp()) return;

  try {
    if (window.localStorage.getItem(INSTALL_HINT_KEY) === 'shown') return;
    window.localStorage.setItem(INSTALL_HINT_KEY, 'shown');
  } catch {
    // If localStorage is unavailable, just show the hint once this session.
  }

  showToast('Install on iPhone: Safari -> Share -> Add to Home Screen', {
    actionLabel: 'Dismiss',
    duration: 5200
  });
}

function promptNextCameraCapture() {
  showToast('한 장 읽었어요. 바로 다음 영수증도 찍을까요?', {
    actionLabel: '한 장 더 찍기',
    persistent: true,
    onAction: () => {
      triggerCameraFeedback();
      cameraCaptureInput.click();
    }
  });
}

async function parseReceiptFiles(fileList, loadingMessage, options = {}) {
  const files = Array.from(fileList || []).filter(Boolean);
  const { append = false, source = 'files' } = options;

  if (!files.length) return false;

  const formData = new FormData();
  files.forEach((file) => formData.append('receipts', file));

  // Remember this call so the user can retry it after a failure.
  lastParseAction = { type: 'files', files, loadingMessage, options };

  if (source === 'camera') {
    cameraFab.classList.add('is-busy');
    showToast('영수증 읽는 중...', { persistent: true });
  }
  showLoading(loadingMessage);
  isProcessing = true;
  updateUIState();
  log('parse-files', `uploading ${files.length} file(s)`);

  try {
    let response;
    try {
      response = await fetch('/api/parse-files', { method: 'POST', body: formData });
    } catch (networkError) {
      logError('parse-files:network', networkError);
      throw new Error('네트워크 연결을 확인해 주세요. 오프라인이거나 연결이 불안정해요.');
    }

    const data = await safeParseJsonResponse(response, '영수증을 읽는 중 오류가 발생했어요.');
    if (!response.ok) {
      logError('parse-files:server', `HTTP ${response.status}`);
      throw new Error(data.error || '서버에서 영수증을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.');
    }

    const nextRows = prepareParsedRows(data.results || []);
    rows = append ? [...rows, ...nextRows] : nextRows;
    renderRows();
    persistAllRows();

    // Pan the view down to the review results so the user notices the parsed cards.
    if (previewCard) {
      requestAnimationFrame(() => previewCard.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }

    const failed = nextRows.filter((row) => row._error).length;
    log('parse-files', `done — ${nextRows.length - failed} ok, ${failed} failed`);
    if (failed > 0) {
      showToast(`${failed}건을 읽지 못했어요. 실패한 카드의 '다시 시도'를 눌러 주세요.`, { duration: 3600 });
    } else if (source === 'camera') {
      promptNextCameraCapture();
    }
    return true;
  } catch (error) {
    logError('parse-files', error);
    showToast(error.message || '영수증을 읽지 못했어요.', {
      actionLabel: '다시 시도',
      persistent: true,
      onAction: () => retryLastParse()
    });
    return false;
  } finally {
    if (source === 'camera') {
      cameraFab.classList.remove('is-busy');
    }
    isProcessing = false;
    hideLoading();
    updateUIState();
  }
}

function isImageFile(file) {
  return Boolean(
    file
    && (String(file.type || '').startsWith('image/')
      || /\.(png|jpe?g|webp|bmp|gif|heic|heif)$/i.test(String(file.name || '')))
  );
}

function isTextFile(file) {
  return Boolean(
    file
    && (String(file.type || '').startsWith('text/')
      || /\.txt$/i.test(String(file.name || '')))
  );
}

function supportsLocalHybridOcr() {
  return Boolean(
    browserOcr
    && receiptParser
    && typeof browserOcr.isSupported === 'function'
    && browserOcr.isSupported()
    && typeof browserOcr.recognizeFile === 'function'
    && typeof receiptParser.parseReceiptText === 'function'
  );
}

function isOnline() {
  return window.navigator.onLine !== false;
}

function scoreParsedRow(row) {
  if (!row || row.ok === false) return -1000;

  let score = 0;
  if (String(row.description || '').trim()) score += 3;
  if (String(row.amount || '').trim()) score += 3;
  if (String(row.date || '').trim()) score += 3;
  if (String(row.category || '').trim() && row.category !== 'Uncategorized') score += 2;
  if (String(row.rawText || '').trim().length >= 40) score += 2;
  if (String(row.rawText || '').split('\n').map((line) => line.trim()).filter(Boolean).length >= 4) score += 1;
  score += Math.min(4, Math.floor(Number(row._ocrScore || 0) / 20));

  return score;
}

function mergeParsedRows(primary, secondary) {
  return {
    ...primary,
    sourceName: primary.sourceName || secondary.sourceName || '',
    rawText: primary.rawText || secondary.rawText || '',
    thumbnail: primary.thumbnail || secondary.thumbnail || null,
    _ocrScore: Math.max(Number(primary._ocrScore || 0), Number(secondary._ocrScore || 0))
  };
}

function chooseHybridResult(localRow, serverRow) {
  if (!localRow || localRow.ok === false) return serverRow;
  if (!serverRow || serverRow.ok === false) return localRow;

  const localScore = scoreParsedRow(localRow);
  const serverScore = scoreParsedRow(serverRow);
  const preferServer = serverScore > localScore + 1
    || (!localRow.amount && !!serverRow.amount)
    || (!localRow.date && !!serverRow.date)
    || (!localRow.description && !!serverRow.description)
    || ((localRow.category === 'Uncategorized' || !localRow.category)
      && serverRow.category
      && serverRow.category !== 'Uncategorized');

  return preferServer
    ? mergeParsedRows(serverRow, localRow)
    : mergeParsedRows(localRow, serverRow);
}

function shouldUseServerRefine(localRow, file) {
  if (!isOnline() || isTextFile(file)) return false;
  if (!localRow || localRow.ok === false) return true;
  if (!localRow.amount || !localRow.date || !localRow.description) return true;
  if (!localRow.category || localRow.category === 'Uncategorized') return true;
  return Number(localRow._ocrScore || 0) < 72;
}

async function parseFileLocally(file) {
  if (isTextFile(file)) {
    const text = await file.text();
    const parsed = receiptParser.parseReceiptText(text, file.name);
    return {
      ok: true,
      ...parsed,
      thumbnail: null,
      _ocrScore: 100
    };
  }

  if (!supportsLocalHybridOcr() || !isImageFile(file)) {
    return null;
  }

  const ocr = await browserOcr.recognizeFile(file);
  const parsed = receiptParser.parseReceiptText(ocr.text, file.name);

  return {
    ok: true,
    ...parsed,
    thumbnail: ocr.thumbnail || null,
    _ocrScore: ocr.score || 0
  };
}

async function parseFileViaServer(file) {
  const formData = new FormData();
  formData.append('receipts', file);

  let response;
  try {
    response = await fetch('/api/parse-files', { method: 'POST', body: formData });
  } catch (networkError) {
    return {
      ok: false,
      stage: 'network',
      error: networkError.message || 'Network request failed.',
      sourceName: file.name
    };
  }

  const data = await safeParseJsonResponse(response, 'The server could not finish reading this receipt.');
  if (!response.ok) {
    return {
      ok: false,
      stage: 'network',
      error: data.error || `HTTP ${response.status}`,
      sourceName: file.name
    };
  }

  const first = Array.isArray(data.results) ? data.results[0] : null;
  if (!first) {
    return {
      ok: false,
      stage: 'parse',
      error: 'The server returned no parsed result.',
      sourceName: file.name
    };
  }

  return first.ok === false
    ? { ...first, sourceName: first.sourceName || file.name }
    : { ...first, ok: true, _ocrScore: Number(first._ocrScore || 0) };
}

function buildCombinedError(file, localRow, serverRow) {
  const detail = [localRow && localRow.error, serverRow && serverRow.error].filter(Boolean).join(' | ');
  return {
    ok: false,
    stage: (serverRow && serverRow.stage) || (localRow && localRow.stage) || 'ocr',
    error: detail || 'The receipt could not be read in either local or server OCR mode.',
    sourceName: file.name
  };
}

async function processHybridFile(file) {
  let localRow = null;
  let serverRow = null;

  if ((receiptParser && typeof receiptParser.parseReceiptText === 'function' && isTextFile(file))
    || (supportsLocalHybridOcr() && isImageFile(file))) {
    try {
      localRow = await parseFileLocally(file);
      if (localRow) {
        log('parse-local', `${file.name} score=${localRow._ocrScore || 0}`);
      }
    } catch (error) {
      logError('parse-local', error);
      localRow = {
        ok: false,
        stage: isTextFile(file) ? 'read' : 'ocr',
        error: error.message || 'Local OCR failed.',
        sourceName: file.name
      };
    }
  }

  if (shouldUseServerRefine(localRow, file)) {
    serverRow = await parseFileViaServer(file);
    if (serverRow && serverRow.ok === false) {
      logError('parse-server', serverRow.error);
    }
  }

  if (localRow && localRow.ok !== false) {
    return chooseHybridResult(localRow, serverRow);
  }

  if (serverRow && serverRow.ok !== false) {
    return serverRow;
  }

  if (localRow || serverRow) {
    return buildCombinedError(file, localRow, serverRow);
  }

  if (!isOnline()) {
    return {
      ok: false,
      stage: 'network',
      error: 'Offline mode is active, but local OCR is not available on this device yet.',
      sourceName: file.name
    };
  }

  return parseFileViaServer(file);
}

async function parseReceiptFiles(fileList, loadingMessage, options = {}) {
  const files = Array.from(fileList || []).filter(Boolean);
  const { append = false, source = 'files' } = options;

  if (!files.length) return false;

  lastParseAction = { type: 'files', files, loadingMessage, options };

  if (source === 'camera') {
    cameraFab.classList.add('is-busy');
    showToast('?곸닔利??쎈뒗 以?..', { persistent: true });
  }

  showLoading(loadingMessage);
  isProcessing = true;
  updateUIState();
  log('parse-files', `processing ${files.length} file(s)`);

  try {
    const parsedResults = [];

    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      showLoading(`${loadingMessage} (${index + 1}/${files.length})`);
      parsedResults.push(await processHybridFile(file));
    }

    const nextRows = prepareParsedRows(parsedResults);
    rows = append ? [...rows, ...nextRows] : nextRows;
    renderRows();
    persistAllRows();

    if (previewCard) {
      requestAnimationFrame(() => previewCard.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }

    const failed = nextRows.filter((row) => row._error).length;
    log('parse-files', `done -> ${nextRows.length - failed} ok, ${failed} failed`);
    if (failed > 0) {
      showToast(`${failed}嫄댁쓣 ?쎌? 紐삵뻽?댁슂. ?ㅽ뙣??移대뱶??'?ㅼ떆 ?쒕룄'瑜??뚮윭 二쇱꽭??`, { duration: 3600 });
    } else if (source === 'camera') {
      promptNextCameraCapture();
    }
    return true;
  } catch (error) {
    logError('parse-files', error);
    showToast(error.message || '?곸닔利앹쓣 ?쎌? 紐삵뻽?댁슂.', {
      actionLabel: '?ㅼ떆 ?쒕룄',
      persistent: true,
      onAction: () => retryLastParse()
    });
    return false;
  } finally {
    if (source === 'camera') {
      cameraFab.classList.remove('is-busy');
    }
    isProcessing = false;
    hideLoading();
    updateUIState();
  }
}

function buildCategoryOptions(selected) {
  return categories.map((item) => {
    const isSelected = item.value === selected ? 'selected' : '';
    return `<option value="${item.value}" ${isSelected}>${item.group} · ${item.label}</option>`;
  }).join('');
}

function buildEmptyState() {
  return `
    <article class="empty-state-card">
      <svg class="duck duck-empty" aria-hidden="true"><use href="#duck-mascot"/></svg>
      <div>
        <p class="empty-state-label">No receipts yet</p>
        <p class="empty-state-copy">Upload images to start building your receipt list.</p>
      </div>
    </article>
  `;
}

function describeStage(stage) {
  switch (stage) {
    case 'ocr': return '이미지에서 글자를 읽지 못했어요 (OCR 실패). 더 밝고 선명한 사진으로 다시 시도해 보세요.';
    case 'read': return '파일을 읽지 못했어요. 파일이 손상되었을 수 있어요.';
    case 'parse': return '텍스트에서 항목을 추출하지 못했어요 (파싱 실패).';
    case 'network': return '네트워크 연결 문제로 처리하지 못했어요.';
    default: return '영수증을 처리하지 못했어요.';
  }
}

function describeErrorMessage(row) {
  const detail = String((row && row.error) || '').toLowerCase();

  if (row && row.stage === 'ocr') {
    if (detail.includes('timed out')) {
      return 'OCR processing timed out. The image may be fine, but the server is currently slow or busy. Please retry one receipt at a time.';
    }
    if (detail.includes('failed to start') || detail.includes('missing ocr language data')) {
      return 'The OCR engine could not start yet. The server may have just woken up or is still initializing. Please retry in 30 to 60 seconds.';
    }
  }

  return describeStage(row && row.stage);
}

function buildErrorCard(row, index) {
  const receiptNumber = String(index + 1).padStart(2, '0');
  return `
    <article class="receipt-card receipt-card-error" data-card-index="${index}">
      <div class="receipt-card-head">
        <div class="receipt-head-main">
          <p class="receipt-kicker">Receipt ${receiptNumber}</p>
          <strong class="receipt-error-title">${escapeHtml(row.sourceName || 'Unknown file')}</strong>
        </div>
        <span class="status-badge error" data-role="status">Error</span>
      </div>
      <p class="receipt-error-copy">${escapeHtml(describeErrorMessage(row))}</p>
      ${row.error ? `<pre class="receipt-error-detail">${escapeHtml(row.error)}</pre>` : ''}
      <button class="secondary-btn receipt-retry-btn" type="button" data-retry-parse>다시 시도</button>
      <button class="secondary-btn receipt-delete-btn" type="button" data-delete-id="${escapeHtml(row.id || '')}">Remove</button>
    </article>
  `;
}

async function retryLastParse() {
  if (!lastParseAction) return;
  log('retry', lastParseAction.type);
  if (lastParseAction.type === 'files') {
    await parseReceiptFiles(lastParseAction.files, lastParseAction.loadingMessage, lastParseAction.options);
  }
}

function getReceiptStatus(row) {
  const hasDescription = Boolean(String(row.description || '').trim());
  const hasDate = Boolean(String(row.date || '').trim());
  const hasAmount = Boolean(String(row.amount || '').trim());
  const hasCategory = Boolean(String(row.category || '').trim()) && row.category !== 'Uncategorized';

  if (!hasDescription && !hasAmount) {
    return { label: 'Error', className: 'error' };
  }

  if (hasDescription && hasDate && hasAmount && hasCategory) {
    return { label: 'Ready', className: 'ready' };
  }

  return { label: 'Review', className: 'review' };
}

function getCategoryChipLabel(categoryValue) {
  const category = categories.find((item) => item.value === categoryValue);
  return category ? category.label : 'Needs category';
}

function createOcrSnapshot(row) {
  return {
    date: row.date || '',
    amount: row.amount || '',
    description: row.description || '',
    category: row.category || 'Uncategorized',
    businessPurpose: row.businessPurpose || '',
    thumbnail: row.thumbnail || null,
    rawText: row.rawText || '',
    sourceName: row.sourceName || ''
  };
}

function prepareParsedRows(nextRows) {
  const stamp = nowStamp();
  return (nextRows || []).map((row) => {
    if (row && row.ok === false) {
      return { ...row, id: newId(), _error: true }; // id for delete; not persisted
    }
    // Auto-fill Business Purpose from the detected category (editable later).
    const withPurpose = {
      ...row,
      id: newId(),
      createdAt: stamp,
      updatedAt: stamp,
      businessPurpose: row.businessPurpose || defaultBusinessPurpose(row.category)
    };
    return { ...withPurpose, _ocrOriginal: createOcrSnapshot(withPurpose) };
  });
}

function formatFileMeta(file) {
  const sizeKb = Math.max(1, Math.round(file.size / 1024));
  const extension = (file.name.split('.').pop() || '').toUpperCase();
  return `${extension || 'FILE'} · ${sizeKb} KB`;
}

function normalizeSourceName(value = '') {
  return String(value)
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .replace(/â€¯/g, ' ')
    .trim();
}

function setSelectedUploadFiles(fileList) {
  const nextFiles = Array.from(fileList || []);
  selectedUploadFiles.forEach((file) => {
    if (!nextFiles.includes(file) && uploadPreviewUrls.has(file)) {
      URL.revokeObjectURL(uploadPreviewUrls.get(file));
      uploadPreviewUrls.delete(file);
    }
  });
  selectedUploadFiles = nextFiles;
  selectedUploadFiles.forEach((file) => {
    if (file.type.startsWith('image/') && !uploadPreviewUrls.has(file)) {
      uploadPreviewUrls.set(file, URL.createObjectURL(file));
    }
  });
  syncReceiptInputFiles();
  renderSelectedFiles();
}

function syncReceiptInputFiles() {
  if (typeof DataTransfer === 'undefined') return;
  const dataTransfer = new DataTransfer();
  selectedUploadFiles.forEach((file) => dataTransfer.items.add(file));
  receiptFiles.files = dataTransfer.files;
}

function getPreviewForSource(sourceName) {
  const normalizedSource = normalizeSourceName(sourceName);
  const file = selectedUploadFiles.find((item) => item.type.startsWith('image/')
    && normalizeSourceName(item.name) === normalizedSource);
  return file ? uploadPreviewUrls.get(file) || '' : '';
}

function getPreviewForRow(row) {
  return getPreviewForSource(row && row.sourceName) || (row && row.thumbnail) || '';
}

function toggleHidden(el, hide) {
  if (el) el.classList.toggle('hidden', hide);
}

// Progressive disclosure — single source of truth for what's visible, driven by
// selectedUploadFiles.length, rows.length, saved rows, and the processing flag.
// Frontend visibility/state only; touches no OCR/parse/export/Drive/storage logic.
function updateUIState() {
  const hasFiles = selectedUploadFiles.length > 0;
  const hasRows = rows.length > 0;
  const hasSaved = !!storage && rows.some((row) => row && !row._error);

  // Upload card: the selection summary + "Read receipts" appear only once files exist.
  toggleHidden(uploadSelection, !hasFiles);
  toggleHidden(parseFilesBtn, !hasFiles);

  // Upload card layout: full-width drop zone when empty, two-column (drop zone +
  // selection summary) once files are selected. Purely a CSS-class toggle driven
  // by selectedUploadFiles.length — reverts to full-width when the selection clears.
  if (uploadCard) {
    uploadCard.classList.toggle('upload-card--has-files', hasFiles);
    uploadCard.classList.toggle('upload-card--empty', !hasFiles);
  }

  // Upload zone reframes as "add more" once receipts exist.
  if (uploadZoneText) uploadZoneText.textContent = hasRows ? 'Add more receipts' : 'Drop your receipts here';

  // Receipts review section (with export/Drive) appears only when receipts exist.
  toggleHidden(previewCard, !hasRows);

  // Destructive "Clear saved" is subtle and only shown when there are saved receipts.
  toggleHidden(clearSavedBtn, !hasSaved);

  // Floating duck (take photo) is always available — a persistent quick-capture
  // shortcut shown from the very first load.

  // Exactly one dominant yellow action per state:
  //   files selected -> Read receipts | else receipts exist -> Export Excel
  parseFilesBtn.classList.toggle('is-ready', hasFiles && !isProcessing);
  exportBtn.classList.toggle('is-ready', hasRows && !hasFiles);
}

function renderSelectedFiles() {
  const files = selectedUploadFiles;

  if (!files.length) {
    uploadCountBadge.textContent = 'No files selected';
    uploadSelectionCopy.textContent = 'Selected receipts will appear here.';
    uploadFileList.innerHTML = '';
    parseFilesBtn.textContent = 'Read receipts';
    parseFilesBtn.disabled = true;
    parseFilesBtn.classList.remove('is-ready');
    parseFilesBtn.setAttribute('aria-disabled', 'true');
    clearAllUploadsBtn.classList.add('hidden');
    updateUIState();
    return;
  }

  uploadCountBadge.textContent = `${files.length} file${files.length > 1 ? 's' : ''} ready`;
  uploadSelectionCopy.textContent = 'Ready. Tap “Read receipts” to turn these into receipt cards.';
  parseFilesBtn.textContent = files.length > 1 ? `Read ${files.length} receipts` : 'Read receipt';
  parseFilesBtn.disabled = false;
  parseFilesBtn.classList.add('is-ready');
  parseFilesBtn.setAttribute('aria-disabled', 'false');
  clearAllUploadsBtn.classList.remove('hidden');
  uploadFileList.innerHTML = files.map((file, index) => `
    <article class="upload-file-chip">
      <div class="upload-file-icon" aria-hidden="true"></div>
      <div class="upload-file-copy">
        <strong>${escapeHtml(file.name)}</strong>
        <span>${escapeHtml(formatFileMeta(file))}</span>
      </div>
      <button class="upload-file-remove" type="button" data-remove-upload-index="${index}" aria-label="Remove ${escapeHtml(file.name)}">Remove</button>
    </article>
  `).join('');
  updateUIState();
}

function removeSelectedUploadFile(index) {
  setSelectedUploadFiles(selectedUploadFiles.filter((_, fileIndex) => fileIndex !== index));
}

function isMissingValue(value) {
  return !String(value || '').trim();
}

function updateReceiptCard(index) {
  const card = previewBody.querySelector(`[data-card-index="${index}"]`);
  if (!card || !rows[index]) return;

  const row = rows[index];
  const status = getReceiptStatus(row);
  const statusBadge = card.querySelector('[data-role="status"]');
  const dateChip = card.querySelector('[data-role="date-chip"]');
  const categoryChip = card.querySelector('[data-role="category-chip"]');
  const sourceChip = card.querySelector('[data-role="source-chip"]');
  const dateInput = card.querySelector('[data-role="date-input"]');
  const amountInput = card.querySelector('[data-role="amount-input"]');
  const dateGroup = card.querySelector('[data-role="date-group"]');
  const amountGroup = card.querySelector('[data-role="amount-group"]');

  if (statusBadge) {
    statusBadge.className = `status-badge ${status.className}`;
    statusBadge.textContent = status.label;
  }

  if (dateChip) {
    dateChip.textContent = row.date || 'Add date';
  }

  if (categoryChip) {
    categoryChip.textContent = getCategoryChipLabel(row.category);
  }

  if (sourceChip) {
    sourceChip.textContent = row.sourceName || 'Manual entry';
  }

  if (dateInput) {
    dateInput.classList.toggle('input-missing', isMissingValue(row.date));
  }

  if (amountInput) {
    amountInput.classList.toggle('input-missing', isMissingValue(row.amount));
  }

  if (dateGroup) {
    dateGroup.classList.toggle('needs-attention', isMissingValue(row.date));
  }

  if (amountGroup) {
    amountGroup.classList.toggle('needs-attention', isMissingValue(row.amount));
  }
}

function renderRows() {
  if (!rows.length) {
    previewBody.innerHTML = buildEmptyState();
    updateUIState();
    return;
  }

  previewBody.innerHTML = rows.map((row, index) => {
    if (row._error) {
      return buildErrorCard(row, index);
    }
    const status = getReceiptStatus(row);
    const receiptNumber = String(index + 1).padStart(2, '0');
    const previewUrl = getPreviewForRow(row);
    const missingDate = isMissingValue(row.date);
    const missingAmount = isMissingValue(row.amount);

    return `
      <article class="receipt-card" data-card-index="${index}">
        <div class="receipt-card-head">
          <div class="receipt-head-main">
            <p class="receipt-kicker">Receipt ${receiptNumber}</p>
            <input
              class="preview-input receipt-title"
              data-field="description"
              data-index="${index}"
              value="${escapeHtml(row.description || '')}"
              placeholder="Receipt description"
            />
          </div>
          <div class="receipt-side">
            <span class="status-badge ${status.className}" data-role="status">${status.label}</span>
            <label class="field-group receipt-amount-group ${missingAmount ? 'needs-attention' : ''}" data-role="amount-group">
              <span>Amount</span>
              <input
                class="preview-input money ${missingAmount ? 'input-missing' : ''}"
                data-role="amount-input"
                data-field="amount"
                data-index="${index}"
                value="${escapeHtml(row.amount || '')}"
                placeholder="$0.00"
              />
            </label>
          </div>
        </div>
        <div class="receipt-meta-row">
          <span class="chip chip-index">Receipt ${receiptNumber}</span>
          <span class="chip chip-date" data-role="date-chip">${escapeHtml(row.date || 'Add date')}</span>
          <span class="chip chip-category" data-role="category-chip">${escapeHtml(getCategoryChipLabel(row.category))}</span>
          <span class="chip chip-source" data-role="source-chip">${escapeHtml(row.sourceName || 'Manual entry')}</span>
          <button class="receipt-delete-btn" type="button" data-delete-id="${escapeHtml(row.id || '')}">Remove</button>
        </div>
        <div class="receipt-card-body ${previewUrl ? 'has-compare-panel' : ''}">
          <div class="receipt-editor-pane">
            <div class="receipt-fields">
              <label class="field-group ${missingDate ? 'needs-attention' : ''}" data-role="date-group">
                <span>Date</span>
                <input
                  class="preview-input ${missingDate ? 'input-missing' : ''}"
                  data-role="date-input"
                  data-field="date"
                  data-index="${index}"
                  value="${escapeHtml(row.date || '')}"
                  placeholder="YYYY-MM-DD"
                />
              </label>
              <label class="field-group">
                <span>Category</span>
                <select class="preview-select" data-field="category" data-index="${index}">
                  ${buildCategoryOptions(row.category || 'Uncategorized')}
                </select>
              </label>
            </div>
            <label class="field-group business-purpose-group">
              <span>Business Purpose</span>
              <textarea
                class="preview-input business-purpose-input"
                data-field="businessPurpose"
                data-index="${index}"
                rows="2"
                placeholder="Why is this a business expense?"
              >${escapeHtml(row.businessPurpose || '')}</textarea>
            </label>
            <details class="raw-preview">
              <summary>Raw OCR preview</summary>
              ${previewUrl ? `
                <div class="raw-preview-media">
                  <img src="${previewUrl}" alt="${escapeHtml(row.sourceName || 'Receipt preview')}" />
                </div>
              ` : ''}
              <pre>${escapeHtml(row.rawText || 'No OCR text available.')}</pre>
            </details>
          </div>
          ${previewUrl ? `
            <aside class="receipt-compare-panel">
              <p class="compare-panel-label">Receipt image</p>
              <button class="receipt-thumb-button" type="button" data-open-thumb="${index}">
                <img class="receipt-thumb" src="${previewUrl}" alt="${escapeHtml(row.sourceName || 'Receipt thumbnail')}" />
                <span class="receipt-thumb-copy">
                  <strong>Compare with source</strong>
                  <span>This stays beside the fields so you can correct while looking at the receipt.</span>
                </span>
              </button>
              <div class="receipt-thumb-stage">
                <img src="${previewUrl}" alt="${escapeHtml(row.sourceName || 'Receipt preview')}" />
              </div>
              <button class="secondary-btn reset-ocr-btn" type="button" data-reset-ocr="${index}">Reset to OCR</button>
            </aside>
          ` : `
            <aside class="receipt-compare-panel no-image-panel">
              <p class="compare-panel-label">Receipt image</p>
              <p class="compare-panel-copy">No image preview is available for this entry, but you can still compare against the raw OCR text and reset the fields if needed.</p>
              <button class="secondary-btn reset-ocr-btn" type="button" data-reset-ocr="${index}">Reset to OCR</button>
            </aside>
          `}
        </div>
      </article>
    `;
  }).join('');
  updateUIState();
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

previewBody.addEventListener('input', (event) => {
  const target = event.target;
  const index = Number(target.dataset.index);
  const field = target.dataset.field;
  if (Number.isInteger(index) && rows[index]) {
    rows[index][field] = target.value;
    updateReceiptCard(index);
    saveRowSoon(rows[index]);
  }
});

previewBody.addEventListener('change', (event) => {
  const target = event.target;
  const index = Number(target.dataset.index);
  const field = target.dataset.field;
  if (Number.isInteger(index) && rows[index]) {
    rows[index][field] = target.value;
    if (field === 'category') {
      maybeAutofillPurpose(index);
    }
    updateReceiptCard(index);
    saveRowSoon(rows[index]);
  }
});

previewBody.addEventListener('click', (event) => {
  const deleteButton = event.target.closest('[data-delete-id]');
  if (deleteButton) {
    const id = deleteButton.dataset.deleteId;
    if (id && window.confirm('이 영수증을 삭제할까요?')) {
      const idx = rows.findIndex((r) => r && r.id === id);
      if (idx !== -1) {
        rows.splice(idx, 1);
        renderRows();
      }
      if (storage) storage.deleteReceipt(id);
      log('storage', `deleted ${id}`);
    }
    return;
  }

  const retryButton = event.target.closest('[data-retry-parse]');
  if (retryButton) {
    retryLastParse();
    return;
  }

  const resetButton = event.target.closest('[data-reset-ocr]');
  if (resetButton) {
    const index = Number(resetButton.dataset.resetOcr);
    if (Number.isInteger(index) && rows[index] && rows[index]._ocrOriginal) {
      rows[index] = {
        ...rows[index],
        ...rows[index]._ocrOriginal
      };
      rows[index].updatedAt = nowStamp();
      renderRows();
      saveRowSoon(rows[index]);
    }
    return;
  }

  const thumbButton = event.target.closest('[data-open-thumb]');
  if (thumbButton) {
    const index = Number(thumbButton.dataset.openThumb);
    const panel = previewBody.querySelector(`[data-card-index="${index}"] .receipt-thumb-stage img`);
    if (panel) {
      panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
});

receiptFiles.addEventListener('change', () => {
  setSelectedUploadFiles(receiptFiles.files);
});

uploadFileList.addEventListener('click', (event) => {
  const removeButton = event.target.closest('[data-remove-upload-index]');
  if (!removeButton) return;
  removeSelectedUploadFile(Number(removeButton.dataset.removeUploadIndex));
});

clearAllUploadsBtn.addEventListener('click', () => {
  setSelectedUploadFiles([]);
});

parseFilesBtn.addEventListener('click', async () => {
  hideToast();
  if (!selectedUploadFiles.length) return;
  parseFilesBtn.classList.remove('is-ready');
  const ok = await parseReceiptFiles(selectedUploadFiles, 'Reading receipts…');
  // On success the files have become receipt cards — clear the selection so the
  // state advances cleanly to "receipts exist" (Export becomes the primary CTA).
  if (ok) {
    setSelectedUploadFiles([]);
  } else {
    renderSelectedFiles();
  }
});

cameraFab.addEventListener('pointerdown', () => {
  cameraFab.classList.add('is-pressed');
});

['pointerup', 'pointercancel', 'pointerleave'].forEach((eventName) => {
  cameraFab.addEventListener(eventName, () => {
    cameraFab.classList.remove('is-pressed');
  });
});

cameraFab.addEventListener('click', () => {
  triggerCameraFeedback();
  hideToast();
  cameraCaptureInput.click();
});

if (takePhotoBtn) {
  takePhotoBtn.addEventListener('click', () => {
    hideToast();
    cameraCaptureInput.click();
  });
}

cameraCaptureInput.addEventListener('change', async () => {
  const shouldAppend = rows.length > 0;
  await parseReceiptFiles(
    cameraCaptureInput.files,
    'Scanning captured receipt…',
    { append: shouldAppend, source: 'camera' }
  );
  cameraCaptureInput.value = '';
});

// Single Excel export — always includes the receipt images (merged from the old
// text-only + with-images buttons).
exportBtn.addEventListener('click', async () => {
  if (!rows.length) return;
  showLoading('Creating Excel file…');
  log('export', `exporting ${rows.length} rows (with images)`);
  try {
    const response = await fetch('/api/export/xlsx-thumbnails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // keep thumbnail (embedded in the sheet); drop _ocrOriginal (a duplicate thumbnail)
      body: JSON.stringify({ rows: rows.map(({ _ocrOriginal, ...rest }) => rest) })
    });
    if (!response.ok) {
      const data = await safeParseJsonResponse(response, '엑셀 파일을 만들지 못했어요.');
      throw new Error(data.error || '엑셀 파일을 만들지 못했어요.');
    }
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'receipts.xlsx';
    a.click();
    window.URL.revokeObjectURL(url);
  } catch (error) {
    logError('export', error);
    showToast(error.message);
  } finally {
    hideLoading();
  }
});

async function ensureDriveConnected() {
  const res = await fetch('/api/drive/status');
  const { connected } = await res.json();
  if (connected) return true;
  return connectDriveViaPopup();
}

// Opens the Google login/consent popup and resolves once connected (or cancelled).
function connectDriveViaPopup() {
  return new Promise((resolve) => {
    const popup = window.open('/api/drive/auth', 'drive-auth', 'width=520,height=680');
    if (!popup) {
      showToast('팝업이 차단됐어요. 팝업 허용 후 다시 시도해 주세요.');
      resolve(false);
      return;
    }
    log('drive', 'opened connect popup');
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      window.removeEventListener('message', onMessage);
      clearInterval(poll);
      resolve(val);
    };
    const onMessage = (event) => {
      if (event.origin !== window.location.origin) return;
      if (event.data && event.data.type === 'drive-connected') {
        try { popup.close(); } catch (e) { /* ignore */ }
        finish(true);
      }
    };
    window.addEventListener('message', onMessage);
    // Fallback: poll status (in case postMessage is blocked) and detect a
    // popup the user closed without finishing.
    const poll = setInterval(async () => {
      try {
        const r = await fetch('/api/drive/status');
        const { connected } = await r.json();
        if (connected) { try { popup.close(); } catch (e) {} finish(true); return; }
      } catch (e) { /* keep polling */ }
      if (popup.closed) finish(false);
    }, 1000);
  });
}

// Google Drive upload ships in a later update — show a friendly notice for now.
// (The Drive backend + connect flow above stay in place for when it's enabled.)
driveBtn.addEventListener('click', () => {
  showToast('Google Drive는 다음 업데이트에서 사용할 수 있어요.', { duration: 2600 });
});

// --- Phase 2-2: profession/character profile + onboarding -------------------
function findPreset(id) {
  return presets.find((p) => p.id === id) || null;
}

// Reorder the category dropdown so the profile's priority categories come first.
// Never locks/removes categories; derives from masterCategories (idempotent).
function reorderCategoriesFor(preset) {
  if (!masterCategories.length) return;
  const priority = (preset && preset.priorityCategories) || [];
  if (!priority.length) { categories = masterCategories.slice(); return; }
  const prioritySet = new Set(priority);
  const top = [];
  priority.forEach((value) => {
    const found = masterCategories.find((c) => c.value === value);
    if (found) top.push(found);
  });
  const rest = masterCategories.filter((c) => !prioritySet.has(c.value));
  categories = [...top, ...rest];
}

function applyImageWithFallback(img, src) {
  if (!img) return;
  img.onerror = () => { img.onerror = null; img.src = DEFAULT_CHARACTER_IMAGE; };
  img.src = src || DEFAULT_CHARACTER_IMAGE;
}

function personalizeHero(profile) {
  const preset = findPreset(profile.professionId);
  applyImageWithFallback(heroCharacterImg, preset && preset.image);
  if (heroCharacterImg) heroCharacterImg.alt = (preset && preset.label) || 'Acorn helper';
  if (heroCharacterSlot) heroCharacterSlot.classList.remove('hidden');
  if (heroCopy) heroCopy.textContent = `${profile.characterName} is helping you turn receipts into tax-ready records.`;
  if (editProfileBtn) editProfileBtn.classList.remove('hidden');
}

function applyProfile(profile) {
  if (!profile) return;
  activeProfilePreset = findPreset(profile.professionId);
  reorderCategoriesFor(activeProfilePreset);
  personalizeHero(profile);
}

// --- Onboarding carousel (swipe/scroll-snap card picker) --------------------
// Renders the presets as a horizontal, center-snapping carousel. Selection is
// whichever card is centered; the "Next" button advances to the name step with
// that preset — the downstream save logic (professionId/Label/characterId) is
// unchanged.
function renderCharacterGrid(selectedId) {
  if (!characterGrid) return;
  characterGrid.innerHTML = presets.map((p, i) => `
    <button class="dux-card" type="button" role="option" data-preset-id="${escapeHtml(p.id)}" data-index="${i}" aria-label="${escapeHtml(p.label)}">
      <img class="dux-card-img" src="${escapeHtml(p.image)}" alt="" data-fallback="${DEFAULT_CHARACTER_IMAGE}" />
      <span class="dux-card-label">${escapeHtml(p.label)}</span>
    </button>
  `).join('');
  characterGrid.querySelectorAll('.dux-card-img').forEach((img) => {
    img.onerror = () => { img.onerror = null; img.src = img.dataset.fallback; };
  });
  if (carouselDots) {
    carouselDots.innerHTML = presets.map((p, i) => `
      <button class="dux-dot" type="button" data-dot="${i}" aria-label="${escapeHtml(p.label)}"></button>
    `).join('');
  }

  const startIndex = selectedId
    ? Math.max(0, presets.findIndex((p) => p.id === selectedId))
    : 0;
  setActiveCard(startIndex);
  // Center after the overlay has laid out (needs a real clientWidth).
  requestAnimationFrame(() => centerCard(startIndex, false));
}

function centerCard(index, smooth) {
  if (!characterGrid) return;
  index = Math.max(0, Math.min(presets.length - 1, index));
  const card = characterGrid.children[index];
  if (!card) return;
  if (characterGrid.clientWidth === 0) {           // not laid out yet — retry
    requestAnimationFrame(() => centerCard(index, smooth));
    return;
  }
  const target = card.offsetLeft - (characterGrid.clientWidth - card.clientWidth) / 2;
  characterGrid.scrollTo({ left: target, behavior: smooth ? 'smooth' : 'auto' });
}

function setActiveCard(index) {
  if (!presets.length) return;
  carouselIndex = Math.max(0, Math.min(presets.length - 1, index));
  selectedPreset = presets[carouselIndex] || null;

  if (characterGrid) {
    Array.from(characterGrid.children).forEach((c, i) => c.classList.toggle('is-selected', i === carouselIndex));
  }
  if (carouselDots) {
    Array.from(carouselDots.children).forEach((d, i) => d.classList.toggle('is-active', i === carouselIndex));
  }
  if (carouselName) carouselName.textContent = selectedPreset ? selectedPreset.label : '';
  if (carouselDesc) carouselDesc.textContent = selectedPreset ? (selectedPreset.description || '') : '';
  if (carouselNextBtn) carouselNextBtn.disabled = !selectedPreset;
  if (carouselPrev) carouselPrev.disabled = carouselIndex === 0;
  if (carouselNext) carouselNext.disabled = carouselIndex === presets.length - 1;
}

// The card whose centre is nearest the carousel's centre.
function nearestCardIndex() {
  if (!characterGrid || !characterGrid.children.length) return carouselIndex;
  const mid = characterGrid.scrollLeft + characterGrid.clientWidth / 2;
  let best = 0;
  let bestDist = Infinity;
  Array.from(characterGrid.children).forEach((c, i) => {
    const cc = c.offsetLeft + c.clientWidth / 2;
    const d = Math.abs(cc - mid);
    if (d < bestDist) { bestDist = d; best = i; }
  });
  return best;
}

function showOnboarding(isEdit) {
  if (!onboardingOverlay) return;
  const current = isEdit && profileStore ? profileStore.get() : null;
  selectedPreset = current ? findPreset(current.professionId) : null;
  renderCharacterGrid(selectedPreset ? selectedPreset.id : null);
  onboardingStepChoose.classList.remove('hidden');
  onboardingStepName.classList.add('hidden');
  onboardingOverlay.classList.remove('hidden');
  onboardingOverlay.setAttribute('aria-hidden', 'false');
}

function hideOnboarding() {
  if (!onboardingOverlay) return;
  onboardingOverlay.classList.add('hidden');
  onboardingOverlay.setAttribute('aria-hidden', 'true');
}

function goToNameStep(preset) {
  selectedPreset = preset;
  const existing = profileStore ? profileStore.get() : null;
  const prefill = (existing && existing.characterId === preset.characterId && existing.characterName)
    ? existing.characterName
    : (preset.defaultCharacterName || 'Ducky');
  characterNameInput.value = prefill;
  onboardingChosen.innerHTML = `
    <img class="onboarding-chosen-img" src="${escapeHtml(preset.image)}" alt="" data-fallback="${DEFAULT_CHARACTER_IMAGE}" />
    <span>${escapeHtml(preset.label)}</span>`;
  const chosenImg = onboardingChosen.querySelector('.onboarding-chosen-img');
  if (chosenImg) chosenImg.onerror = () => { chosenImg.onerror = null; chosenImg.src = chosenImg.dataset.fallback; };
  onboardingStepChoose.classList.add('hidden');
  onboardingStepName.classList.remove('hidden');
  characterNameInput.focus();
}

function finishOnboarding() {
  if (!selectedPreset) return;
  const name = String(characterNameInput.value || '').trim() || selectedPreset.defaultCharacterName || 'Ducky';
  const profile = {
    professionId: selectedPreset.id,
    professionLabel: selectedPreset.label,
    characterId: selectedPreset.characterId,
    characterName: name,
    completedAt: nowStamp(),
    presetVersion: PRESET_VERSION
  };
  if (profileStore) profileStore.save(profile);
  hideOnboarding();
  applyProfile(profile);
  renderRows(); // re-render so dropdowns reflect reordered categories
  log('profile', `saved ${profile.professionId} (${profile.characterName})`);
  showToast(`${profile.characterName} 준비 완료!`);
}

if (characterGrid) {
  // Tapping a card centers it (selection = centered card; "Next" advances).
  characterGrid.addEventListener('click', (event) => {
    const card = event.target.closest('[data-preset-id]');
    if (!card) return;
    centerCard(Number(card.dataset.index), true);
  });

  // Keep the active card / caption / dots in sync as the carousel scrolls
  // (touch swipe, trackpad, momentum). Throttled to one update per frame.
  let scrollRaf = null;
  characterGrid.addEventListener('scroll', () => {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = null;
      const i = nearestCardIndex();
      if (i !== carouselIndex) setActiveCard(i);
    });
  });

  // Left/right arrow keys move between cards when the carousel is focused.
  characterGrid.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); centerCard(carouselIndex - 1, true); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); centerCard(carouselIndex + 1, true); }
  });
}

if (carouselPrev) carouselPrev.addEventListener('click', () => centerCard(carouselIndex - 1, true));
if (carouselNext) carouselNext.addEventListener('click', () => centerCard(carouselIndex + 1, true));

if (carouselDots) {
  carouselDots.addEventListener('click', (event) => {
    const dot = event.target.closest('[data-dot]');
    if (dot) centerCard(Number(dot.dataset.dot), true);
  });
}

if (carouselNextBtn) {
  carouselNextBtn.addEventListener('click', () => {
    if (selectedPreset) goToNameStep(selectedPreset);
  });
}

// Re-center the active card if the viewport size changes while onboarding is open.
window.addEventListener('resize', () => {
  if (onboardingOverlay && !onboardingOverlay.classList.contains('hidden')
      && onboardingStepChoose && !onboardingStepChoose.classList.contains('hidden')) {
    centerCard(carouselIndex, false);
  }
});
if (onboardingBackBtn) {
  onboardingBackBtn.addEventListener('click', () => {
    onboardingStepName.classList.add('hidden');
    onboardingStepChoose.classList.remove('hidden');
  });
}
if (onboardingFinishBtn) {
  onboardingFinishBtn.addEventListener('click', finishOnboarding);
}
if (characterNameInput) {
  characterNameInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') finishOnboarding();
  });
}
if (editProfileBtn) {
  editProfileBtn.addEventListener('click', () => showOnboarding(true));
}

if (clearSavedBtn) {
  clearSavedBtn.addEventListener('click', async () => {
    if (!window.confirm('이 기기에 저장된 영수증을 모두 지웁니다. 계속할까요?')) return;
    rows = [];
    renderRows();
    if (storage) await storage.clearReceipts();
    log('storage', 'cleared all saved receipts');
    showToast('저장된 영수증을 모두 지웠어요.');
  });
}

init();
