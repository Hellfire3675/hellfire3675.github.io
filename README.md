# Beatpress BP-16

**[Play Beatpress in your browser](https://hellfire3675.github.io/)** · [Developer guide](src/README.md)

A browser drum machine for sketching a beat and taking it with you as a WAV loop. Eight synthesized voices, sixteen steps and four independent pattern banks run entirely on your device.

![Midnight Drive, the opening Beatpress pattern, shown as eight rows of sixteen steps at 112 BPM](docs/midnight-drive.svg)

## Make your first loop

1. [Open Beatpress](https://hellfire3675.github.io/). To play offline, [download the project](https://github.com/Hellfire3675/hellfire3675.github.io/archive/refs/heads/main.zip), extract it, and open **index.html** in a modern browser.
2. Press **Play** to hear *Midnight Drive*. Each numbered column lasts one sixteenth note. Steps 01, 05, 09 and 13 mark the four beats.
3. Try adding a kick on step 09 and a clap on step 05. Drag across a row to paint notes, or start on a lit pad to erase them.
4. Raise **Swing** to 30% to hear alternate steps land later. Drag a knob up or down, or focus it and use the arrow keys. Double-click to reset.
5. Choose **Export WAV** to save one bar as 44.1 kHz, 16-bit mono PCM. The file reflects the active bank, tempo, swing, muted tracks and master volume.

## Play and edit

| Control | What it does |
| --- | --- |
| Space | Play or pause. The square Stop button rewinds to step 01. |
| 1–8 or a drum name | Play a sound without changing the grid. |
| M next to a drum | Mute that row while keeping its notes. |
| Arrow keys on a pad, then Enter | Navigate the grid and toggle the selected note. |
| A–D buttons | Switch between four independently editable loops. |
| Pattern menu | Load any of six presets into the current bank. |
| Randomize | Make a new beat with a steady downbeat and backbeat. |
| Clear | Start an empty pattern at the current tempo. |
| Ctrl+Z or Cmd+Z | Undo up to 50 edits per bank during this session. |

On smaller screens, switch between **Steps 1–8** and **Steps 9–16**. Playback always covers all sixteen steps.

## Where beats are saved

The browser saves your four banks and volume locally when storage is available. Moving the files, switching browsers or clearing site data can make saved beats unavailable. Export loops you want to keep. A WAV preserves the audio, while the editable steps stay in your browser.

## Development

The app uses plain HTML, CSS, JavaScript, Canvas and Web Audio. It has no package dependencies, sample downloads or backend.

With Node.js 20 or newer, run these commands from the repository root.

```sh
node --test
node tools/pack.js
```

The second command creates a single-file player and a sample WAV in `dist/`. See the [developer README](src/README.md) for the audio design, preset format and browser checks.
