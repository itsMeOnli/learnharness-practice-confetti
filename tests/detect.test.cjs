'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { concludeCalls, celebrates, examine } = require('../src/lib/detect.cjs');
const { SeenIds } = require('../src/lib/seen.cjs');
const { createWatcher } = require('../src/lib/watcher.cjs');

// Shapes copied from real saved v0.8.0 practice records.
const call = (id, outcome) => ({ type: 'toolCall', id, name: 'conclude', arguments: { outcome, verdict: 'v', rung: null, missClass: null, retest: false } });
const result = (id, isError = false) => ({ role: 'toolResult', toolCallId: id, toolName: 'conclude', isError, content: [] });
const assistant = (...parts) => ({ role: 'assistant', content: [{ type: 'text', text: 'ok' }, ...parts] });
function practice(id, ...problems) {
  const messages = [{ role: 'user', content: 'go', timestamp: 1 }];
  for (const [callId, outcome, opts = {}] of problems) {
    messages.push(assistant(call(callId, outcome)));
    if (!opts.unsettled) messages.push(result(callId, opts.error === true));
  }
  return { id, kind: 'practice', messages };
}

test('outcome filter: solved always; solvedWithHints only with the setting', () => {
  assert.equal(celebrates('solved'), true);
  assert.equal(celebrates('solvedWithHints'), false);
  assert.equal(celebrates('solvedWithHints', { withHints: true }), true);
  for (const o of ['movedOn', 'surrendered', 'dismissed', null, 'SOLVED']) assert.equal(celebrates(o, { withHints: true }), false, o);
});

test('concludeCalls reads ids, outcomes and whether the host accepted them', () => {
  const record = practice('c', ['a', 'solved'], ['b', 'movedOn', { error: true }], ['c', 'solved', { unsettled: true }]);
  record.messages.push(assistant({ type: 'toolCall', id: 'x', name: 'problem', arguments: {} }));
  assert.deepEqual(concludeCalls(record), [
    { id: 'a', outcome: 'solved', settled: true, accepted: true },
    { id: 'b', outcome: 'movedOn', settled: true, accepted: false },
    { id: 'c', outcome: 'solved', settled: false, accepted: false },
  ]);
  assert.deepEqual(concludeCalls(null), []);
});

test('examine: a rejected solved call never celebrates; unsettled calls wait', () => {
  const record = practice('c', ['a', 'solved', { error: true }], ['b', 'solved', { unsettled: true }]);
  const out = examine(record, new SeenIds(), {});
  assert.deepEqual(out, { fresh: ['a'], celebrate: [] });
});

test('SeenIds dedupes and keeps the newest past the cap', () => {
  const seen = new SeenIds([], 3);
  assert.equal(seen.add(['a', 'b', 'a', '', null]), 2);
  seen.add(['c', 'd']);
  assert.deepEqual(seen.toJSON(), ['b', 'c', 'd']);
  assert.equal(seen.has('a'), false);
  assert.equal(seen.has('d'), true);
});

function fixture(sessions) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pc-'));
  const store = new Map(sessions.map(s => [s.id, s]));
  const learning = {
    listSessions: () => [...store.values()].map(s => ({ id: s.id, kind: s.kind ?? 'teach' })),
    getSession: id => store.get(id) ?? null,
  };
  const emitted = [];
  const make = () => createWatcher({ learning, dir, emit: (topic, data) => emitted.push({ topic, ...data }) });
  return { dir, store, emitted, make };
}

test('first-run backfill: existing solves never fire, new ones fire once', async () => {
  const f = fixture([practice('p1', ['old', 'solved']), { id: 't1', kind: 'teach', messages: [] }]);
  const w = f.make();
  assert.equal(await w.backfill(), 1);
  await w.check('p1');
  assert.deepEqual(f.emitted, []);

  f.store.get('p1').messages.push(assistant(call('new', 'solved')), result('new'));
  // Both app events arrive for the same turn: one burst.
  w.onEvent({ type: 'record-changed', chatId: 'p1' });
  w.onEvent({ type: 'turn-settled', chatId: 'p1' });
  await w.idle();
  assert.deepEqual(f.emitted, [{ topic: 'celebrate', chatId: 'p1', outcome: 'solved' }]);

  // A restart (fresh watcher, same data folder) does not fire again.
  const again = f.make();
  await again.backfill();
  await again.check('p1');
  assert.equal(f.emitted.length, 1);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(f.dir, 'seen.json'), 'utf8')), { version: 1, ids: ['old', 'new'] });
});

test('only practice sessions, only watched events, only celebrating outcomes', async () => {
  const teach = { id: 't', kind: 'teach', messages: [] };
  const f = fixture([practice('p'), teach]);
  const w = f.make();
  await w.backfill();
  teach.messages.push(assistant(call('t1', 'solved')), result('t1'));
  const p = f.store.get('p');
  p.messages.push(assistant(call('m', 'movedOn')), result('m'), assistant(call('s', 'surrendered')), result('s'), assistant(call('h', 'solvedWithHints')), result('h'));
  w.onEvent({ type: 'turn-settled', chatId: 't' });
  w.onEvent({ type: 'turn-settled', chatId: 'p' });
  w.onEvent({ type: 'chats-changed' });
  w.onEvent({ type: 'turn-started', chatId: 'p' });
  await w.idle();
  assert.deepEqual(f.emitted, []);
  assert.equal(w.seen.has('h'), true, 'hinted solve is marked seen so enabling the setting later never fires it');

  await w.saveSettings({ withHints: true });
  p.messages.push(assistant(call('h2', 'solvedWithHints')), result('h2'));
  await w.check('p');
  assert.deepEqual(f.emitted, [{ topic: 'celebrate', chatId: 'p', outcome: 'solvedWithHints' }]);
});

test('an unsettled call fires once its result is saved', async () => {
  const f = fixture([practice('p')]);
  const w = f.make();
  await w.backfill();
  const p = f.store.get('p');
  p.messages.push(assistant(call('x', 'solved')));
  await w.check('p');
  assert.equal(f.emitted.length, 0);
  p.messages.push(result('x'));
  await w.check('p');
  assert.equal(f.emitted.length, 1);
});

test('settings validate, persist, and survive a restart', async () => {
  const f = fixture([]);
  const w = f.make();
  assert.deepEqual(w.getSettings(), { withHints: false, intensity: 'normal' });
  await assert.rejects(w.saveSettings({ intensity: 'max' }), /Intensity/);
  await assert.rejects(w.saveSettings({ colour: 'red' }), /Unsupported/);
  await w.saveSettings({ intensity: 'high' });
  assert.deepEqual(f.make().getSettings(), { withHints: false, intensity: 'high' });
});

test('a seen.json from a newer plugin version is refused, not overwritten', () => {
  const f = fixture([]);
  fs.writeFileSync(path.join(f.dir, 'seen.json'), JSON.stringify({ version: 2, ids: [] }));
  assert.throws(() => f.make(), /newer version/);
});

test('nothing is written or emitted after the activation ends', async () => {
  const f = fixture([practice('p')]);
  let live = true;
  const w = createWatcher({ learning: { listSessions: () => [{ id: 'p', kind: 'practice' }], getSession: () => f.store.get('p') }, dir: f.dir, emit: () => f.emitted.push(1), alive: () => live });
  await w.backfill();
  f.store.get('p').messages.push(assistant(call('z', 'solved')), result('z'));
  live = false;
  await w.check('p');
  assert.equal(f.emitted.length, 0);
});
