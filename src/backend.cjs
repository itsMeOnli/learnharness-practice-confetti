'use strict';
const { createWatcher } = require('./lib/watcher.cjs');

/** Backend: watch practice sessions, tell the frontend when a problem is solved. */
/** @param {import('learnharness-plugin-api').PluginBackendContext} ctx */
function activate(ctx) {
  const alive = () => !ctx.signal.aborted;
  const log = error => { if (alive()) console.warn('[practice-confetti]', error?.message ?? error); };
  const watcher = createWatcher({
    learning: ctx.learning,
    dir: ctx.dataDirectory,
    emit: (topic, data) => { if (alive()) ctx.events.emit(topic, data); },
    alive,
    log,
  });

  ctx.handle('get-settings', () => watcher.getSettings());
  ctx.handle('save-settings', input => watcher.saveSettings(input));

  // Mark everything already solved as seen before listening, so old problems
  // never fire. Events that arrive meanwhile queue behind the backfill.
  watcher.backfill().catch(log);
  ctx.events.on(event => watcher.onEvent(event));
}

module.exports = { activate };
