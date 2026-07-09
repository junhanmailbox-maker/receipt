// Acorn Ledger — IndexedDB persistence for receipt rows (Phase 2-1).
// Frontend-only, dependency-free. Exposed as window.AcornStorage.
// Every method returns a Promise and FAILS SAFELY (resolves to a no-op / empty)
// when IndexedDB is unavailable, so the app can keep running session-only.
(function () {
  const DB_NAME = 'acorn-ledger';
  const STORE = 'receipts';
  const VERSION = 1;

  let dbPromise = null;
  let available = typeof indexedDB !== 'undefined' && indexedDB !== null;

  function log() { console.log('[acorn:storage]', ...arguments); }
  function logError() { console.error('[acorn:storage]', ...arguments); }

  function openDb() {
    if (!available) return Promise.reject(new Error('IndexedDB unavailable'));
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      let req;
      try {
        req = indexedDB.open(DB_NAME, VERSION);
      } catch (err) {
        available = false;
        reject(err);
        return;
      }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { available = false; reject(req.error); };
    });
    return dbPromise;
  }

  function readWrite(fn) {
    return openDb().then((db) => new Promise((resolve, reject) => {
      const t = db.transaction(STORE, 'readwrite');
      fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(true);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    }));
  }

  const AcornStorage = {
    get available() { return available; },

    initReceiptStore() {
      return openDb()
        .then(() => { log('ready'); return true; })
        .catch((err) => { available = false; logError('init failed:', err && err.message); return false; });
    },

    getAllReceipts() {
      return openDb().then((db) => new Promise((resolve, reject) => {
        const req = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      })).catch((err) => { logError('getAll failed:', err && err.message); return []; });
    },

    saveReceipt(receipt) {
      if (!receipt || receipt.id == null) return Promise.resolve(false);
      return readWrite((store) => store.put(receipt))
        .catch((err) => { logError('saveReceipt failed:', err && err.message); return false; });
    },

    saveReceipts(receipts) {
      const list = Array.isArray(receipts) ? receipts.filter((r) => r && r.id != null) : [];
      if (!list.length) return Promise.resolve(false);
      return readWrite((store) => list.forEach((r) => store.put(r)))
        .catch((err) => { logError('saveReceipts failed:', err && err.message); return false; });
    },

    deleteReceipt(id) {
      if (id == null) return Promise.resolve(false);
      return readWrite((store) => store.delete(id))
        .catch((err) => { logError('deleteReceipt failed:', err && err.message); return false; });
    },

    clearReceipts() {
      return readWrite((store) => store.clear())
        .catch((err) => { logError('clearReceipts failed:', err && err.message); return false; });
    }
  };

  window.AcornStorage = AcornStorage;
})();
