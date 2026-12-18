# Beatpress developer guide

Open [index.html](../index.html) to run the instrument. The browser loads three deferred scripts in order. They share a small `globalThis.Beatpress` object so the same files work directly from disk and in Node tests.

| File | Responsibility |
| --- | --- |
| [engine.js](engine.js) | Generate the kit, schedule hits, mix a bar and encode PCM audio. |
| [patterns.js](patterns.js) | Decode the six factory grooves and build random variations. |
| [app.js](app.js) | Render the controls, handle gestures, draw the waveform and persist edits. |
| [pack.js](../tools/pack.js) | Inline the scripts, stylesheet and logo for offline distribution. |

## Timing and audio

A bar of 4/4 lasts `240 / bpm` seconds. For zero-based step `i`, its onset in seconds is

```js
(i + (i % 2) * swing / 100) * 15 / bpm
```

At 120 BPM, step 02 normally arrives at 125 ms. A swing value of 20 moves it to 150 ms. Step 03 stays at 250 ms.

The scheduler checks the audio clock every 16 ms and queues hits up to 85 ms ahead. The playhead advances when a queued onset reaches the clock. Pause discards queued sources and remembers the first unplayed step. Stop also rewinds the sequence. Background tab throttling can interrupt live playback.

Each drum uses an envelope, pitched oscillators, seeded noise or a combination of these. The live player and offline renderer share the same 44,100 Hz sample arrays. The WAV renderer wraps late decays around the start of the bar, applies soft clipping and master volume, and writes a 44-byte RIFF header followed by signed 16-bit mono samples.

## Add a pattern

Append a tuple to `grooves` in [patterns.js](patterns.js). Keep the first four entries available for the initial banks. Use a short title, a tempo from 60 to 180 and swing from 0 to 50.

```js
['Example', 120, 10, '8888 0808 0008 aaaa 2020 0241 0012 4100']
```

Each four-digit hexadecimal mask represents a track in kit order. The high bit is step 01. For example, `8888` is `1000 1000 1000 1000`, a hit on every beat. The preset selector picks up new entries automatically.

## Verify changes

Run `node --test` from the root. The [test suite](../tests/engine.test.js) checks timing, independent preset data, levels, WAV encoding, loop tails, muting and generated patterns.

Before publishing a UI change, check these behaviors in a browser.

- Drag across a row, then undo once. The entire gesture should disappear.
- Edit bank A, switch to B and reload. The app should reopen B, and A should retain its edit.
- On a narrow screen, use the right arrow on step 08 to reveal step 09.
- Mute a track and export a loop. The muted track should be absent.
- Clear a pattern and try exporting it. A message should explain how to add an audible step.

Local storage uses `beatpress.v1`. Undo history stays in memory, and volume is global across banks. For a portable build, run `node tools/pack.js` and open `dist/Beatpress.html` on its own.
