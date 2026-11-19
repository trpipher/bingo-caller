# Bingo Caller

A full-screen Bingo Caller desktop app for events and game nights. Built with Electron; ships as a Windows installer and a portable `.exe`.

## Download (Windows)

- **Releases:** open the repository's **Releases** page and download `BingoCaller-Setup-<version>.exe` (installer) or `BingoCaller-Portable-<version>.exe` (no install needed).
- **Latest build:** open the **Actions** tab, pick the most recent successful "Build Windows installer" run, and download the **BingoCaller-Windows** artifact (a zip containing the `.exe` files).

> **SmartScreen warning:** the installer is not code-signed, so Windows SmartScreen may show "Windows protected your PC". Click **More info → Run anyway**.

## Run from source

```
npm install
npm start
```

Build installers locally with `npm run dist:win` (Windows) or `npm run dist`. Output goes to `dist/`.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| Space | Call next number |
| Backspace / Ctrl+Z | Undo |
| Ctrl+Shift+N | New game |
| F11 | Toggle fullscreen |
| Esc | Close the open dialog (help / pattern editor); with nothing open, exit fullscreen |
| V | Voice on/off |
| A | Auto-call |
| H | Help |
| Ctrl+Q | Quit |

(Alt+F4 also quits.) All shortcuts except Esc are paused while the pattern editor is open, so you can type a name freely.

## Caller voices

The announcer uses recorded voices, chosen from the drop-down next to the **Voice** button (V toggles voice on/off):

- **Linda (US)** (default): Piper `en_US-ljspeech-high`, trained on the LJ Speech dataset (public domain).
- **Cori (British)**: Piper `en_GB-cori-high`, trained on LibriVox recordings (public domain).
- **Norman (US)**: Piper `en_US-norman-medium`, trained on LibriVox recordings (public domain).
- **Computer voice**: the system speech synthesiser (only offered if the platform has one); it is also the fallback if a clip cannot be played.

Each call plays e.g. "B. 7." and, if **Nicknames** is on, then the traditional nickname ("Lucky seven."). Spoken nicknames follow the Nicknames toggle. Changing the voice plays a short preview. The clips (`src/renderer/audio/<voice>/call-NN.ogg`, `nick-NN.ogg`) were pre-generated with [Piper](https://github.com/rhasspy/piper) (MIT) from public-domain datasets, ship inside the app and work fully offline.

**Regenerate or add a voice:** `pip install piper-tts`, install `ffmpeg`, download the voice models (`.onnx` + `.onnx.json`) from <https://huggingface.co/rhasspy/piper-voices>, then run `python tools/generate_voices.py <models_dir>`. To add a voice, add it to `VOICES` in `tools/generate_voices.py` and to `VOICES` in `src/renderer/app.js`. After editing a nickname in `app.js`, re-run the script so the spoken clip matches.

## Winning patterns

The **Playing for** panel shows the current pattern and lets you pick another. Built-in patterns: Any Line, Four Corners, X, Postage Stamp, Picture Frame, Blackout / Coverall, Letter T, Letter L, Diamond, Plus / Cross, Kite, Letter H, Letter E and Small Box.

**Custom patterns**

- **New** (or choose "New custom pattern..." at the bottom of the pattern list) opens the editor: type a name (max 30 characters, unique), click squares on the 5x5 grid (the centre is always FREE), then **Save**. Use **Clear** / **Fill all** for quick starts.
- **Edit** changes the selected custom pattern (rename, redraw, or **Delete** - click twice to confirm). **Duplicate** copies the current pattern, built-in or custom, into the editor as "<name> copy".
- Custom patterns are saved on this computer (localStorage key `bingo-caller-patterns-v1`) and appear under "My patterns". Deleting the selected pattern falls back to Any Line.
- **Export** downloads `my-bingo-patterns.json`; **Import** loads such a file. The format is an array of `{ "name": "...", "rows": ["10001", "01010", "00100", "01010", "10001"] }` (5 strings of 5 characters, `1` = square to cover). Invalid entries are skipped, and a name that already exists gets " (2)", " (3)"... appended.

**Adding a built-in pattern (developers):** add an entry to the `PATTERNS` object near the top of `src/renderer/app.js`:

```js
diamond: { name: 'Diamond', cells: mask(['00100', '01010', '10001', '01010', '00100']) },
```

Rows are top to bottom, columns B I N G O; index 12 (the centre) is the free space.

## Web demo (GitHub Pages)

The UI runs entirely in the browser, so `.github/workflows/pages.yml` publishes `src/renderer` to GitHub Pages on every push to `main` (or run it manually from the Actions tab). The hosted page shows a "Web demo · Get the Windows app" badge linking to the latest release; the badge is hidden in the desktop app and when opening the file locally.

One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**. Game state and custom patterns are saved in each visitor's own browser.
