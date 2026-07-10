// Acorn Ledger — local profile storage (Phase 2-2).
// Small localStorage wrapper so we can migrate later (e.g. to IndexedDB)
// without touching callers. Exposed as window.AcornProfile.
// Every access is guarded — never throws, so a disabled/blocked localStorage
// simply behaves as "no profile" and the app keeps working.
(function () {
  const KEY = 'acorn:profile';

  function log() { console.log('[acorn:profile]', ...arguments); }

  const AcornProfile = {
    get() {
      try {
        const raw = window.localStorage.getItem(KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        log('read unavailable:', e && e.message);
        return null;
      }
    },

    save(profile) {
      try {
        window.localStorage.setItem(KEY, JSON.stringify(profile));
        return true;
      } catch (e) {
        log('save unavailable:', e && e.message);
        return false;
      }
    },

    clear() {
      try {
        window.localStorage.removeItem(KEY);
        return true;
      } catch (e) {
        log('clear unavailable:', e && e.message);
        return false;
      }
    },

    isComplete() {
      const p = this.get();
      return !!(p && p.characterId);
    }
  };

  window.AcornProfile = AcornProfile;
})();
