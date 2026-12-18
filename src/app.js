(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const { tracks, preset, names, createPlayer, wave, render, randomize, offset, duration } = Beatpress;
  const colors = ['#ff6037', '#ff9253', '#ffc555', '#e4db69', '#99d698', '#59cebe', '#76b8fb', '#b49aed'];
  const shapes = [
    'M1 12h2C5 0 10 0 11 12s6 10 7 0q1-5 3 0h2',
    'M1 12h3l2-6 3 12 3-15 3 17 2-12 2 7 2-3h2',
    'M2 15 7 6m0 12 5-13m0 14 5-13m0 11 5-10',
    'M2 15h20M5 10h14M12 6v4m0 5v3',
    'M2 17h20M4 10l16-4m-8-2v4m0 9v3',
    'M2 11h20M5 11c0 10 14 10 14 0M8 7l2-3m4 3 2-3',
    'M3 9c0-5 18-5 18 0s-18 5-18 0v7c0 5 18 5 18 0V9',
    'M1 12h5l2-7 4 14 3-11 2 4h6'
  ];
  const key = 'beatpress.v1';
  const letters = 'ABCD';
  const fresh = () => ({ active: 0, banks: [0, 1, 2, 3].map(preset), volume: 80 });
  const between = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  const flags = (row, n) => Array.isArray(row) && row.length === n && row.every(v => typeof v === 'boolean');
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(key));
      if (s && between(s.active, 0, 3) && between(s.volume, 0, 100) &&
          s.banks.length === 4 && s.banks.every(b => typeof b.name === 'string' &&
          between(b.bpm, 60, 180) && between(b.swing, 0, 50) && flags(b.muted, 8) &&
          b.rows.length === 8 && b.rows.every(r => flags(r, 16)))) return s;
    } catch { /* Storage can be blocked or the saved data can be invalid. */ }
    return fresh();
  }

  const state = load(), bank = () => state.banks[state.active];
  const history = [[], [], [], []];
  const undoList = () => history[state.active];
  let playing = false, current = -1, stroke = null, frame, toastTimer;
  const player = createPlayer(bank, showStep);
  const dialog = $('dialog'), groove = $('#groove'), sequence = $('#sequence');

  function save() {
    try { localStorage.setItem(key, JSON.stringify(state)); }
    catch {
      $('#save').classList.add('error');
      $('#save').textContent = 'Storage unavailable · session only';
    }
  }

  function toast(message) {
    clearTimeout(toastTimer);
    $('#toast').textContent = message;
    toastTimer = setTimeout(() => { $('#toast').textContent = ''; }, 2100);
  }

  function remember() {
    const past = undoList();
    past.push(JSON.stringify(bank()));
    if (past.length > 50) past.shift();
    $('#back').disabled = false;
  }

  function undo() {
    if (!undoList().length) return;
    state.banks[state.active] = JSON.parse(undoList().pop());
    refresh();
  }

  function make(tag, className, parent, text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text !== undefined) el.textContent = text;
    parent.append(el);
    return el;
  }

  function button(parent, className, label, text) {
    const el = make('button', className, parent, text);
    el.setAttribute('aria-label', label);
    el.title = label;
    return el;
  }

  function press(el, active) { el.setAttribute('aria-pressed', String(active)); }

  const banks = Array.from(letters, (letter, i) => {
    const el = button($('.banks'), '', 'Bank ' + letter, letter);
    el.onclick = () => {
      state.active = i;
      refresh();
    };
    return el;
  });

  groove.add(new Option('Load a preset…', ''));
  groove.options[0].disabled = true;
  names.forEach((name, i) => groove.add(new Option(name, String(i))));
  groove.onchange = () => {
    remember();
    state.banks[state.active] = preset(Number(groove.value));
    refresh();
  };

  function addDial(prop, label, min, max, unit, defaultValue) {
    const container = make('div', 'dial', $('#knobs'));
    make('label', '', container, label).htmlFor = prop;
    const ring = make('div', 'ring', container);
    const value = make('output', '', container);
    value.htmlFor.add(prop);
    const input = make('input', '', container);
    Object.assign(input, { id: prop, type: 'range', min, max });
    const target = () => prop === 'volume' ? state : bank();
    const sync = () => {
      const n = target()[prop];
      input.value = n;
      input.setAttribute('aria-valuetext', n + unit);
      value.textContent = n + unit;
      ring.style.setProperty('--angle', 284 * (n - min) / (max - min) + 'deg');
    };
    let drag;
    function set(n) {
      n = Math.min(max, Math.max(min, Math.round(n)));
      if (target()[prop] === n) return;
      if (prop !== 'volume' && !drag?.edited) remember();
      if (drag) drag.edited = true;
      target()[prop] = n;
      if (prop === 'volume') player.setVolume(n);
      sync();
      queueScope();
      save();
    }
    input.onpointerdown = e => {
      if (e.button !== 0) return;
      e.preventDefault();
      input.focus();
      input.setPointerCapture(e.pointerId);
      drag = { y: e.clientY, value: target()[prop] };
    };
    input.onpointermove = e => {
      if (drag) set(drag.value + (drag.y - e.clientY) * (max - min) / 155);
    };
    input.onlostpointercapture = () => { drag = null; };
    input.onpointercancel = () => { drag = null; };
    input.oninput = () => set(Number(input.value));
    input.ondblclick = () => set(defaultValue);
    return sync;
  }
  const syncDials = [
    addDial('bpm', 'Tempo', 60, 180, ' BPM', 112),
    addDial('swing', 'Swing', 0, 50, '%', 0),
    addDial('volume', 'Volume', 0, 100, '%', 80)
  ];

  const canvas = $('#scope'), ctx = canvas.getContext('2d');
  const peaks = new Float32Array(108);
  function queueScope() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const samples = render(bank(), state.volume);
      peaks.fill(0);
      samples.forEach((sample, i) => {
        const j = Math.floor(i * peaks.length / samples.length);
        peaks[j] = Math.max(peaks[j], Math.abs(sample));
      });
      drawScope();
    });
  }

  function drawScope() {
    const {width, height} = canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#ff884619';
    for (let x = 0; x < width; x += 25) ctx.fillRect(x, 0, 1.5, height);
    for (let y = 10; y < height; y += 20) ctx.fillRect(0, y, width, 1.5);
    const cursor = offset(bank(), current) / duration(bank());
    peaks.forEach((v, i) => {
      const h = Math.max(1.5, v * 82);
      ctx.fillStyle = current >= 0 && i / peaks.length < cursor ? '#ffbf84' : '#ff732e';
      ctx.fillRect(i * width / peaks.length, height / 2 - h, 3.2, h * 2);
    });
    if (current >= 0) {
      ctx.fillStyle = '#ffd3ae';
      ctx.fillRect(cursor * width, 0, 3, height);
    }
  }

  function row(className) {
    const line = make('div', 'line ' + className, sequence);
    const channel = make('div', 'channel', line);
    const groups = Array.from({length: 4}, () => make('div', 'group', line));
    return {line, channel, groups};
  }

  const ruler = row('numbers');
  const labels = Array.from({length: 16}, (_, i) =>
    make('span', '', ruler.groups[i >> 2], String(i + 1).padStart(2, '0')));
  const lanes = tracks.map((name, voice) => {
    const {line, channel, groups} = row('track');
    line.style.setProperty('--tone', colors[voice]);
    const trigger = button(channel, 'trigger', 'Play ' + name + ' (' + (voice + 1) + ')');
    trigger.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + shapes[voice] + '"/></svg>' + name;
    trigger.onclick = () => preview(voice);
    const mute = button(channel, 'mute', 'Mute ' + name, 'M');
    mute.onclick = () => {
      remember();
      bank().muted[voice] = !bank().muted[voice];
      refresh();
    };
    const pads = Array.from({length: 16}, (_, step) => {
      const pad = button(groups[step >> 2], 'pad', name + ' step ' + (step + 1));
      pad.dataset.voice = voice;
      pad.dataset.step = step;
      pad.onclick = e => {
        if (e.detail !== 0) return;
        remember();
        paint(pad, !bank().rows[voice][step]);
        save();
      };
      return pad;
    });
    return {line, trigger, mute, pads};
  });

  function paint(pad, active) {
    const {voice, step} = pad.dataset;
    bank().rows[voice][step] = active;
    press(pad, active);
    queueScope();
  }

  sequence.onpointerdown = e => {
    if (!e.target.matches('.pad') || e.button !== 0 || stroke) return;
    e.preventDefault();
    const {voice, step} = e.target.dataset;
    remember();
    stroke = { id: e.pointerId, active: !bank().rows[voice][step], voice, step: Number(step) };
    sequence.setPointerCapture(e.pointerId);
    paint(e.target, stroke.active);
    if (stroke.active && !playing && !bank().muted[voice]) preview(Number(voice));
  };
  sequence.onpointermove = e => {
    if (stroke?.id !== e.pointerId) return;
    const pad = document.elementFromPoint(e.clientX, e.clientY)?.closest('.pad');
    if (!pad) return;
    const {voice, step} = pad.dataset;
    // Fast drags can skip pads between consecutive pointer events.
    if (voice === stroke.voice) {
      const from = Math.min(stroke.step, Number(step));
      const to = Math.max(stroke.step, Number(step));
      if (from === to) return;
      for (let i = from; i <= to; i++) paint(lanes[voice].pads[i], stroke.active);
    } else {
      paint(pad, stroke.active);
    }
    stroke.voice = voice;
    stroke.step = Number(step);
  };
  sequence.onlostpointercapture = e => {
    if (stroke?.id === e.pointerId) { stroke = null; save(); }
  };

  function showStep(step) {
    for (const idx of [current, step]) {
      if (idx < 0) continue;
      labels[idx].classList.toggle('playing', idx === step);
      lanes.forEach(lane => lane.pads[idx].classList.toggle('playing', idx === step));
    }
    current = step;
    drawScope();
  }

  function preview(voice) {
    player.preview(voice, state.volume);
    const el = lanes[voice].trigger;
    el.classList.add('hit');
    setTimeout(() => el.classList.remove('hit'), 125);
  }

  function transport(mode) {
    playing = mode === 'play';
    if (playing) player.play(state.volume);
    else player.stop(mode === 'stop');
    if (mode === 'stop') showStep(-1);
    $('#toggle span').textContent = playing ? 'Pause' : 'Play';
    $('#toggle use').setAttribute('href', playing ? '#pause' : '#play');
  }
  const toggle = () => transport(playing ? 'pause' : 'play');
  $('#toggle').onclick = toggle;
  $('#reset').onclick = () => transport('stop');
  $('#back').onclick = undo;
  $('#random').onclick = () => { remember(); randomize(bank()); refresh(); };
  $('#clear').onclick = () => {
    remember();
    bank().rows.forEach(r => r.fill(false));
    bank().muted.fill(false);
    bank().name = 'Blank Canvas';
    refresh();
  };
  $('#guide').onclick = () => dialog.showModal();
  $('#close-guide').onclick = () => dialog.close();
  $('#export').onclick = () => {
    if (!state.volume || !bank().rows.some((r, i) => !bank().muted[i] && r.some(Boolean))) {
      toast('Add an audible step and turn up the volume first.');
      return;
    }
    const url = URL.createObjectURL(new Blob([wave(bank(), state.volume)], {type: 'audio/wav'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'beatpress-' + letters[state.active] + '-' + bank().bpm + 'bpm.wav';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    toast('WAV ready · one bar at ' + bank().bpm + ' BPM');
  };

  const pages = Array.from(document.querySelectorAll('.pages button'));
  pages.forEach((el, i) => {
    el.onclick = () => {
      sequence.classList.toggle('second', i === 1);
      pages.forEach((btn, j) => press(btn, j === i));
    };
  });

  document.addEventListener('keydown', e => {
    if (dialog.open || e.target === groove || e.altKey) return;
    if (e.target.matches('.pad') && e.key.startsWith('Arrow')) {
      e.preventDefault();
      const { voice, step } = e.target.dataset;
      const nextVoice = Number(voice) + (e.key === 'ArrowDown') - (e.key === 'ArrowUp');
      const nextStep = Number(step) + (e.key === 'ArrowRight') - (e.key === 'ArrowLeft');
      const next = lanes[nextVoice]?.pads[nextStep];
      if (next && !next.getClientRects().length) pages[nextStep >> 3].click();
      next?.focus();
      return;
    }
    if (e.repeat) return;
    if (e.metaKey || e.ctrlKey) {
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      return;
    }
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    if (/^[1-8]$/.test(e.key)) preview(Number(e.key) - 1);
  });

  function refresh() {
    $('#pattern').textContent = bank().name;
    groove.value = '';
    $('#back').disabled = !undoList().length;
    banks.forEach((el, i) => press(el, i === state.active));
    syncDials.forEach(sync => sync());
    lanes.forEach(({line, mute, pads}, i) => {
      line.classList.toggle('muted', bank().muted[i]);
      press(mute, bank().muted[i]);
      pads.forEach((pad, j) => press(pad, bank().rows[i][j]));
    });
    queueScope();
    save();
  }
  refresh();
})();
