const test = require('node:test');
const assert = require('node:assert/strict');
const { calculate, reply } = require('./assistant-core.js');

test('calculates arithmetic with precedence, parentheses, and exponents', () => {
  assert.equal(calculate('(12 + 8) * 3'), '60');
  assert.equal(calculate('2 ^ 3 + 1'), '9');
  assert.equal(calculate('10 / 0'), null);
});

test('does not execute or accept non-arithmetic input as a calculation', () => {
  assert.equal(calculate('globalThis.process.exit()'), null);
  assert.equal(calculate('1 + unknown'), null);
});

test('answers supported built-in knowledge and explicitly identifies offline limits', () => {
  assert.match(reply('What is photosynthesis?'), /use sunlight/);
  assert.match(reply('Tell me about quantum computing'), /fully offline/);
  assert.match(reply('Who are you?'), /not a cloud AI model/);
});

test('provides local writing assistance', () => {
  assert.match(reply('Rewrite: i dont know'), /I don’t know\./);
  assert.match(reply('Write an email about the meeting'), /Subject: the meeting/);
});
