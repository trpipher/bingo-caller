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
| Esc | Exit fullscreen |
| V | Voice on/off |
| A | Auto-call |
| H | Help |
| Ctrl+Q | Quit |

(Alt+F4 also quits.)
