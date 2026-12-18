const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/engine.js');
require('../src/patterns.js');
const { preset, names, rate, wave, render, offset, duration, randomize } = globalThis.Beatpress;

test('all factory patterns are independent, audible 8 by 16 grids', () => {
  names.forEach((name, i) => {
    const bank = preset(i);
    assert.equal(bank.name, name);
    assert.equal(bank.rows.length, 8);
    assert.ok(bank.rows.every(row => row.length === 16 && row.some(Boolean)));
    const pcm = render(bank, 100);
    assert.ok(pcm.every(v => Math.abs(v) <= 1));
    assert.ok(pcm.some(v => Math.abs(v) > .2));
    bank.rows[0][0] = false;
    assert.equal(preset(i).rows[0][0], true);
  });
});

test('swing delays alternate hits without shifting beats or changing bar length', () => {
  const bank = preset(0);
  for (const bpm of [60, 112, 180]) {
    for (const swing of [0, 25, 50]) {
      Object.assign(bank, {bpm, swing});
      for (let i = 0; i < 16; i++) assert.ok(offset(bank, i + 1) > offset(bank, i));
      assert.equal(offset(bank, 16), duration(bank));
      assert.equal(offset(bank, 4), 60 / bpm);
      assert.equal(offset(bank, 1) > 15 / bpm, swing > 0);
    }
  }
});

test('WAV header and data contain one bar of repeatable 16-bit mono audio', () => {
  const bank = preset(2);
  const bytes = Buffer.from(wave(bank, 80));
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bytes.toString('ascii', 8, 12), 'WAVE');
  assert.equal(bytes.readUInt32LE(4), bytes.length - 8);
  assert.equal(bytes.readUInt16LE(22), 1);
  assert.equal(bytes.readUInt32LE(24), rate);
  assert.equal(bytes.readUInt16LE(34), 16);
  assert.equal(bytes.readUInt32LE(40), 2 * Math.round(rate * duration(bank)));
  assert.deepEqual(bytes, Buffer.from(wave(bank, 80)));
  assert.ok(bytes.subarray(44).some(Boolean));
});

test('tails wrap to the next bar and muted tracks export silence', () => {
  const bank = preset(0);
  bank.rows.forEach(row => row.fill(false));
  bank.rows[0][15] = true;
  assert.ok(render(bank, 80).subarray(0, 100).some(Boolean));
  bank.muted[0] = true;
  assert.ok(render(bank, 100).every(v => v === 0));
  assert.ok(render(preset(1), 0).every(v => v === 0));
});

test('every generated groove has downbeats and a backbeat', () => {
  const bank = preset(1);
  randomize(bank);
  assert.ok(bank.rows[0][0] && bank.rows[0][8]);
  assert.ok(bank.rows[1][4] && bank.rows[1][12]);
});
