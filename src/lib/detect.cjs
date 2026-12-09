'use strict';
/**
 * Find finished practice problems in a saved session record.
 *
 * The practice agent ends a problem with its `conclude` tool. A saved record
 * holds that as an assistant content part
 *   { type: 'toolCall', id, name: 'conclude', arguments: { outcome, ... } }
 * followed by a `toolResult` message with the same toolCallId. A call the host
 * rejected (no active problem, bad input) has a result with isError: true and
 * never counts. `conclude` is an internal tool name: a future LearnHarness
 * version may rename it, and then nothing here matches (no confetti, no harm).
 */

const OUTCOMES = Object.freeze(['solved', 'solvedWithHints', 'movedOn', 'surrendered', 'dismissed']);

/** Every conclude call in message order: { id, outcome, settled, accepted }. */
function concludeCalls(record) {
  const calls = [];
  const byId = new Map();
  for (const message of Array.isArray(record?.messages) ? record.messages : []) {
    if (message?.role === 'assistant' && Array.isArray(message.content)) {
      for (const part of message.content) {
        if (part?.type !== 'toolCall' || part.name !== 'conclude' || typeof part.id !== 'string' || !part.id) continue;
        const outcome = typeof part.arguments?.outcome === 'string' ? part.arguments.outcome : null;
        const call = { id: part.id, outcome, settled: false, accepted: false };
        calls.push(call);
        byId.set(part.id, call);
      }
    } else if (message?.role === 'toolResult' && byId.has(message.toolCallId)) {
      const call = byId.get(message.toolCallId);
      call.settled = true;
      call.accepted = message.isError !== true;
    }
  }
  return calls;
}

/** Whether a finished call earns confetti under the given settings. */
function celebrates(outcome, { withHints = false } = {}) {
  return outcome === 'solved' || (withHints === true && outcome === 'solvedWithHints');
}

/**
 * Compare a record with the seen IDs. Every settled call not seen yet becomes
 * `fresh` (all of them are marked seen, whatever the outcome, so turning a
 * setting on later never fires an old problem). Unsettled calls wait: the
 * next event re-reads the record. `celebrate` lists the fresh accepted calls
 * that earn confetti.
 */
function examine(record, seen, settings) {
  const fresh = [];
  const celebrate = [];
  for (const call of concludeCalls(record)) {
    if (!call.settled || seen.has(call.id)) continue;
    fresh.push(call.id);
    if (call.accepted && celebrates(call.outcome, settings)) celebrate.push({ id: call.id, outcome: call.outcome });
  }
  return { fresh, celebrate };
}

/** IDs of every conclude call in the record, settled or not (first-run backfill). */
function allCallIds(record) {
  return concludeCalls(record).map(call => call.id);
}

module.exports = { OUTCOMES, concludeCalls, celebrates, examine, allCallIds };
