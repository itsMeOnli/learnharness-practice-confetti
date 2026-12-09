import test from 'node:test';
import assert from 'node:assert/strict';
import { showingChat } from '../src/route.js';
import { bursts, MULTIPLIER } from '../src/effect.js';

test('showingChat matches only that session route', () => {
  assert.equal(showingChat('/chat/chat_mw8u5kxb_09d23df9', 'chat_mw8u5kxb_09d23df9'), true);
  assert.equal(showingChat('/chat/a%20b/', 'a b'), true);
  assert.equal(showingChat('/chat/other', 'chat_x'), false);
  assert.equal(showingChat('/', 'chat_x'), false);
  assert.equal(showingChat('/plugins/practice-confetti/x', 'x'), false);
  assert.equal(showingChat('/chat/%E0%A4%A', '%E0%A4%A'), false);
});

test('bursts: two corner cannons angled inward, a smaller second wave, intensity scales counts', () => {
  const normal = bursts('normal');
  assert.deepEqual(normal.map(b => [b.delay, b.options.origin.x, b.options.angle]), [[0, 0, 60], [0, 1, 120], [150, 0, 60], [150, 1, 120]]);
  assert.deepEqual(normal.map(b => b.options.particleCount), [100, 100, 45, 45]);
  assert.deepEqual(bursts('low').map(b => b.options.particleCount), [50, 50, 23, 23]);
  assert.deepEqual(bursts('high').map(b => b.options.particleCount), [160, 160, 72, 72]);
  assert.deepEqual(MULTIPLIER, { low: 0.5, normal: 1, high: 1.6 });
});
