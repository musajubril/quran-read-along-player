# Local Quran Read-Along Player

**Live App:** [https://quran-read-along-player.vercel.app](https://quran-read-along-player.vercel.app)

An offline-first, distraction-free local video player built for Quran students and educators. Plays locally stored audio-visual Quran read-along videos directly from your PC drive using the **File System Access API** and **IndexedDB**—with zero backend, zero cloud uploads, and automatic progress resume.

## Features

- **100% Offline & Zero Hosting Cost**: Reads `.mp4` (and `.webm`, `.mkv`, `.mov`) files directly from a local folder in Chrome/Edge via `window.showDirectoryPicker`, with a standard `<input webkitdirectory>` fallback for other browsers.
- **Persistent Folder Handle (IndexedDB)**: Stores your `FileSystemDirectoryHandle` in IndexedDB and ties `requestPermission({ mode: 'read' })` and video playback to the same **Continue Reading** click.
- **One-Tap Continue Reading**: Shows your last viewed Surah, exact saved timestamp, visual progress bar, and resumes with a natural **3-second rewind buffer**.
- **Multi-Trigger Auto-Save**: Saves position on `pause`, every 5 seconds during `timeupdate`, and immediately on `visibilitychange` / `pagehide`.
- **Auto-Advance & Completion Rollover**: Marks a Surah completed at $\ge 98\%$ or `ended` and automatically advances your bookmark to `00:00` of the next Surah in natural numeric order.
- **Read-Along Study Controls**:
  - Pitch-preserved playback speeds: `0.75x`, `0.85x`, `1.0x`, `1.25x`
  - Quick Rewind (`-10s`)
  - A-B Verse Loop with visual markers on the timeline
  - Screen Wake Lock (`navigator.wakeLock`) during playback
  - Keyboard shortcuts (`Space`, `←`/`→`, `R`, `A`/`B`, `Esc`, `M`, `F`, `?`)
- **Surah Playlist Drawer**: Searchable, filterable drawer with completion checkmarks and per-Surah progress bars.
- **PWA Support**: Includes Web App Manifest and offline Service Worker so you can install it like a native desktop app.

## Recommended Video Folder Naming

```text
/Quran-Videos/
├── 001_Al-Fatihah.mp4
├── 002_Al-Baqarah.mp4
├── 003_Ali-Imran.mp4
└── ...
```

Files are automatically sorted using natural numeric sorting (`localeCompare` with `{ numeric: true, sensitivity: 'base' }`).

## Getting Started

```bash
npm install
npm run dev
```

For a production build (with Service Worker PWA caching enabled):

```bash
npm run build
npm run preview
```
