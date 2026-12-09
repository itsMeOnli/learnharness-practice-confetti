'use strict';
const path = require('node:path');
const { writeJsonAtomic, readVersioned } = require('./json-file.cjs');
const { examine, allCallIds } = require('./detect.cjs');
const { SeenIds } = require('./seen.cjs');

const SEEN_VERSION = 1;
const SETTINGS_VERSION = 1;
const INTENSITIES = Object.freeze(['low', 'normal', 'high']);
const DEFAULT_SETTINGS = Object.freeze({ withHints: false, intensity: 'normal' });
const WATCHED = new Set(['record-changed', 'turn-settled']);

function validateSettings(patch, old) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error('Invalid settings.');
  for (const key of Object.keys(patch)) if (!(key in DEFAULT_SETTINGS)) throw new Error(`Unsupported setting: ${key}`);
  const next = { ...old, ...patch };
  if (typeof next.withHints !== 'boolean') throw new Error('"Celebrate solved with hints" must be on or off.');
  if (!INTENSITIES.includes(next.intensity)) throw new Error('Intensity must be low, normal or high.');
  return next;
}

/**
 * Watches saved practice sessions and calls `emit(topic, data)` once per newly
 * solved problem. `alive()` turns false when the activation ends: no file
 * write or emit happens after that.
 */
function createWatcher({ learning, dir, emit, alive = () => true, log = (_error) => {} }) {
  const seenFile = path.join(dir, 'seen.json');
  const settingsFile = path.join(dir, 'settings.json');

  const storedSettings = readVersioned(settingsFile, SETTINGS_VERSION, () => null, () => null);
  let settings = { ...DEFAULT_SETTINGS };
  if (storedSettings) {
    try { settings = validateSettings({ withHints: storedSettings.withHints, intensity: storedSettings.intensity }, DEFAULT_SETTINGS); }
    catch { settings = { ...DEFAULT_SETTINGS }; }
  }
  const storedSeen = readVersioned(seenFile, SEEN_VERSION, () => null, () => null);
  const seen = new SeenIds(Array.isArray(storedSeen?.ids) ? storedSeen.ids : []);

  let chain = Promise.resolve();
  const serial = task => {
    const run = chain.then(task);
    chain = run.catch(() => {});
    return run;
  };
  const saveSeen = () => { if (alive()) writeJsonAtomic(seenFile, { version: SEEN_VERSION, ids: seen.toJSON() }); };

  function practiceRecord(chatId) {
    const record = learning.getSession(chatId);
    return record && record.kind === 'practice' ? record : null;
  }

  /**
   * Mark every conclude call already saved as seen, so problems finished
   * before activation (first install, or while the plugin was off) never fire.
   */
  function backfill() {
    return serial(() => {
      let added = 0;
      for (const item of learning.listSessions()) {
        if (!alive()) return added;
        if (item?.kind !== 'practice') continue;
        let record;
        try { record = learning.getSession(item.id); } catch (error) { log(error); continue; }
        if (record) added += seen.add(allCallIds(record));
      }
      if (added > 0 || !storedSeen) saveSeen();
      return added;
    });
  }

  /** Re-read one chat after an app event; emits for each new solve. */
  function check(chatId) {
    return serial(() => {
      if (!alive() || typeof chatId !== 'string' || !chatId) return [];
      let record;
      try { record = practiceRecord(chatId); } catch (error) { log(error); return []; }
      if (!record) return [];
      const { fresh, celebrate } = examine(record, seen, settings);
      if (fresh.length === 0) return [];
      seen.add(fresh);
      saveSeen();
      if (!alive()) return [];
      for (const call of celebrate) emit('celebrate', { chatId, outcome: call.outcome });
      return celebrate;
    });
  }

  function onEvent(event) {
    if (event && WATCHED.has(event.type)) check(event.chatId).catch(log);
  }

  function getSettings() { return { ...settings }; }
  function saveSettings(patch) {
    return serial(() => {
      const next = validateSettings(patch, settings);
      if (!alive()) throw new Error('The plugin is restarting. Try again.');
      writeJsonAtomic(settingsFile, { version: SETTINGS_VERSION, ...next });
      settings = next;
      return { ...settings };
    });
  }

  return { backfill, check, onEvent, getSettings, saveSettings, seen, idle: () => chain };
}

module.exports = { createWatcher, validateSettings, DEFAULT_SETTINGS, INTENSITIES };
