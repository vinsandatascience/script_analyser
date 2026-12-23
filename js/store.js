(function (global) {
  'use strict';

  // v2 wipes any previous demo scripts or corrupted PDF binary entries cleanly
  const STORAGE_KEY = 'writer_ai_studio_state_v2';

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function defaultState() {
    return {
      activeScriptId: null,
      scripts: [],
      reports: {},
      snapshots: {},
      decisions: {},
      settings: {
        paperDark: false,
        geminiApiKey: '',
        geminiModel: 'gemini-2.5-flash'
      }
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.scripts)) {
        return defaultState();
      }
      return {
        ...defaultState(),
        ...parsed,
        settings: { ...defaultState().settings, ...(parsed.settings || {}) }
      };
    } catch {
      return defaultState();
    }
  }

  let saveTimer = null;
  function saveState(state) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e) {
        console.warn('WRITER AI localStorage save skipped:', e);
      }
    }, 150);
  }

  function resetState() {
    localStorage.removeItem(STORAGE_KEY);
    return defaultState();
  }

  global.WriterAI = global.WriterAI || {};
  global.WriterAI.Store = { loadState, saveState, resetState, deepClone };
})(window);
