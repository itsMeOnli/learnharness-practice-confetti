// Practice Confetti frontend: listen for "celebrate" from the backend and fire
// only in a window that is showing that practice session.
import { createCelebrator } from './effect.js';
import { showingChat } from './route.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}
function child(...parents) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  for (const p of parents) { if (p.aborted) abort(); else p.addEventListener('abort', abort, { once: true }); }
  return controller;
}
const errorText = e => (e && e.message ? e.message : String(e));

/** @param {import('learnharness-plugin-api').PluginFrontendContext} ctx */
export function activate(ctx) {
  const celebrator = createCelebrator();
  ctx.cleanup(() => celebrator.dispose());

  let settings = { withHints: false, intensity: 'normal' };
  const listeners = new Set();
  const publish = next => { settings = next; for (const fn of listeners) fn(); };
  const load = () => ctx.call('get-settings').then(publish).catch(() => { /* keep defaults; settings page shows errors */ });
  load();
  ctx.onResync(load);

  ctx.onNotification(event => {
    if (event.topic !== 'celebrate') return;
    const data = /** @type {{ chatId?: unknown } | undefined} */ (event.data);
    const chatId = data && typeof data.chatId === 'string' ? data.chatId : null;
    if (!chatId || !showingChat(ctx.app.pathname(), chatId)) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    celebrator.fire(settings.intensity);
  });

  ctx.registerSettings((container, hostSignal) => {
    const scope = child(hostSignal, ctx.signal), signal = scope.signal;
    const root = el('div', 'pc-settings');
    const rowsSlot = el('div');
    const testRow = el('div', 'pc-test');
    const testText = el('div', 'pc-test-text');
    testText.append(el('div', 'pc-test-label', 'Test confetti'), el('div', 'pc-test-hint', 'Plays the celebration here, at the chosen intensity.'));
    const buttonSlot = el('div');
    testRow.append(testText, buttonSlot);
    const error = el('p', 'pc-error');
    error.setAttribute('role', 'alert');
    root.append(rowsSlot, testRow, error);
    container.append(root);

    const save = async patch => {
      try { publish(await ctx.call('save-settings', patch)); error.textContent = ''; }
      catch (e) { error.textContent = errorText(e); throw e; }
    };
    /** @returns {import('learnharness-plugin-api').PluginSettingsRow[]} */
    const schema = () => [
      { key: 'withHints', type: 'toggle', label: 'Celebrate "solved with hints"', description: 'Off: only problems solved without hints get confetti.', value: settings.withHints, onChange: v => save({ withHints: v }) },
      { key: 'intensity', type: 'dropdown', label: 'Intensity', value: settings.intensity,
        options: [{ value: 'low', label: 'Low' }, { value: 'normal', label: 'Normal' }, { value: 'high', label: 'High' }], onChange: v => save({ intensity: v }) },
    ];
    const rows = ctx.ui.mountSettingsRows(rowsSlot, { rows: schema() }, { signal });
    const button = ctx.ui.mountButton(buttonSlot, { label: 'Test confetti', size: 'sm', variant: 'outline', onClick: () => celebrator.fire(settings.intensity) }, { signal });
    const refresh = () => { if (!signal.aborted) rows.update({ rows: schema() }); };
    listeners.add(refresh);
    ctx.call('get-settings').then(publish).catch(e => { error.textContent = errorText(e); });
    return () => { listeners.delete(refresh); scope.abort(); rows.dispose(); button.dispose(); root.remove(); };
  });
}
