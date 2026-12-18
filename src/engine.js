// The same deterministic sample bank drives live playback, the scope and WAVs.
(() => {
  'use strict';
  const rate = 44100;
  const tracks = ['Kick', 'Snare', 'Clap', 'Closed hat', 'Open hat', 'Perc', 'Tom', 'Rim'];
  const lengths = [.5, .28, .32, .105, .44, .2, .38, .11];

  function synthesize(voice) {
    let seed = 1847, low = 0;
    const data = new Float32Array(Math.ceil(lengths[voice] * rate));
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      low += .54 * (noise - low);
      const hiss = noise - low;
      const env = decay => Math.exp(-t * decay);
      // Integral of a falling pitch envelope, measured in cycles.
      const sine = (hz, sweep = 0, decay = 1) =>
        Math.sin(2 * Math.PI * (hz * t + sweep * (1 - env(decay)) / decay));
      let v;
      switch (voice) {
        case 0:
          v = .82 * Math.tanh(1.7 * sine(49, 138, 41) * env(10)) + .17 * noise * env(230);
          break;
        case 1:
          v = .54 * sine(182, 90, 67) * env(23) + .84 * (noise - .5 * low) * env(16);
          break;
        case 2: {
          const burst = t < .036 ? Math.exp(-185 * (t % .012)) : .65 * Math.exp(-19 * (t - .036));
          v = (hiss + .32 * low) * burst;
          break;
        }
        case 3:
        case 4:
          v = (.58 * hiss + .048 * (sine(5051) + sine(7993) + sine(10111))) * env(voice === 3 ? 62 : 11);
          break;
        case 5:
          v = (.35 * sine(495, 115, 59) + .21 * sine(733) + .23 * hiss) * env(29);
          break;
        case 6:
          v = .72 * sine(101, 98, 29) * env(14) + .15 * low * env(81);
          break;
        case 7:
          v = (.38 * sine(823) + .23 * sine(1821) + .33 * noise) * env(59);
          break;
      }
      data[i] = v * Math.min(1, i / 12, (data.length - i - 1) / 180);
    }
    return data;
  }

  const kit = tracks.map((_, i) => synthesize(i));
  const duration = bank => 240 / bank.bpm;
  const offset = (bank, step) => (step + (step % 2) * bank.swing / 100) * 15 / bank.bpm;
  const level = (step, voice) => voice === 3 && step % 2 ? .68 : 1;
  const saturate = v => Math.tanh(.95 * v);

  function render(bank, volume) {
    const mix = new Float32Array(Math.round(rate * duration(bank)));
    bank.rows.forEach((row, voice) => {
      if (bank.muted[voice]) return;
      row.forEach((active, step) => {
        if (!active) return;
        const start = Math.round(offset(bank, step) * rate);
        const gain = level(step, voice);
        // Wrap decays into the next bar for a loop without a hard cut.
        kit[voice].forEach((sample, i) => {
          mix[(start + i) % mix.length] += sample * gain;
        });
      });
    });
    return mix.map(sample => saturate(sample) * volume / 100);
  }

  function wave(bank, volume) {
    const pcm = render(bank, volume);
    const bytes = new ArrayBuffer(44 + pcm.byteLength / 2);
    const view = new DataView(bytes);
    function label(offset, value) {
      for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
    }
    label(0, 'RIFF');
    view.setUint32(4, bytes.byteLength - 8, true);
    label(8, 'WAVEfmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, rate, true);
    view.setUint32(28, rate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    label(36, 'data');
    view.setUint32(40, pcm.length * 2, true);
    pcm.forEach((sample, i) => view.setInt16(44 + i * 2, Math.round(sample * 32767), true));
    return bytes;
  }

  function createPlayer(readBank, onStep) {
    let ctx, buffers, output, master, timer, nextTime, nextStep = 0;
    const voices = new Set(), pending = [];
    function unlock(volume) {
      if (!ctx) {
        ctx = new AudioContext();
        buffers = kit.map(data => {
          const buffer = ctx.createBuffer(1, data.length, rate);
          buffer.copyToChannel(data, 0);
          return buffer;
        });
        output = ctx.createWaveShaper();
        output.curve = Float32Array.from({length: 8193}, (_, i) => saturate((i / 4096 - 1) * 8));
        master = ctx.createGain();
        output.connect(master).connect(ctx.destination);
      }
      master.gain.value = volume / 100;
      if (ctx.state !== 'running') ctx.resume();
    }

    function hit(voice, time = ctx.currentTime, step = 0) {
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffers[voice];
      gain.gain.value = level(step, voice) / 8;
      source.connect(gain).connect(output);
      voices.add(source);
      source.onended = () => voices.delete(source);
      source.start(time);
    }

    function tick() {
      const bank = readBank();
      const now = ctx.currentTime;
      // Skip missed notes if the browser suspended timers in a background tab.
      if (nextTime < now - .12) nextTime = now;
      while (nextTime < now + .085) {
        const step = nextStep;
        bank.rows.forEach((row, voice) => {
          if (row[step] && !bank.muted[voice]) hit(voice, nextTime, step);
        });
        pending.push({ time: nextTime, step });
        nextTime += offset(bank, step + 1) - offset(bank, step);
        nextStep = (step + 1) % 16;
      }
      while (pending.length && pending[0].time <= now) onStep(pending.shift().step);
    }

    function stop(reset = true) {
      clearInterval(timer);
      timer = null;
      if (pending.length) nextStep = pending[0].step;
      pending.length = 0;
      for (const source of voices) source.stop();
      voices.clear();
      if (reset) nextStep = 0;
    }

    return {
      play(volume) {
        if (timer) return;
        unlock(volume);
        nextTime = ctx.currentTime + .02;
        tick();
        timer = setInterval(tick, 16);
      },
      preview(voice, volume) { unlock(volume); hit(voice); },
      setVolume(value) { if (master) master.gain.setTargetAtTime(value / 100, ctx.currentTime, .01); },
      stop
    };
  }

  globalThis.Beatpress = { tracks, rate, duration, offset, render, wave, createPlayer };
})();
