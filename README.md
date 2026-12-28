# Local Quran Read-Along Player

> **Live App:** [https://quran-read-along-player.vercel.app](https://quran-read-along-player.vercel.app)
> **Tech Stack:** React 19 · TypeScript · Vite 6 · File System Access API · IndexedDB · Screen Wake Lock API · PWA (Service Worker)

An **offline-first, zero-backend, distraction-free local video player** designed for Quran students and educators. It plays locally stored audio-visual Quran read-along videos—where a reciter's voice is synchronized with on-screen Arabic text—directly from your computer's hard drive and automatically remembers your exact reading position.

When a student pauses or closes the browser, their active Surah, exact timestamp, playback speed, and completed Surah list are saved locally. On their next visit, a single click on **Continue Reading** unlocks the local folder and resumes right where they left off with a natural **3-second rewind buffer**.

---

## Why This Exists

Quran read-along video libraries (114 Surahs in HD `.mp4`) are often tens of gigabytes—expensive to host in the cloud and slow to stream on limited internet. Standard desktop media players like VLC don't track Khatam progress across 114 files, don't offer a one-tap "Continue Reading" flow, and lack Quran-focused study tools like A-B verse looping and pitch-preserved recitation slowdown.

**Local Quran Read-Along Player** solves this by running 100% in the browser with **zero hosting cost, zero uploads, and zero internet dependency** after the first load (or PWA install).

---

## Key Features

### Frictionless Resume & Library Tracking
- **One-Tap "Continue Reading" Hero Card:** Prominently displays the last viewed Surah, saved timestamp (`MM:SS` / `H:MM:SS`), remaining time, visual progress bar, and playback speed.
- **Natural 3-Second Rewind Buffer:** Automatically seeks to `Math.max(0, savedTimestamp - 3)` on resume so students aren't dropped abruptly into the middle of an ayah.
- **Persistent Local Folder Access (IndexedDB):** Stores the `FileSystemDirectoryHandle` in IndexedDB and ties `requestPermission({ mode: 'read' })` and `video.play()` to the same **Continue Reading** click, satisfying both browser file-security rules and autoplay policies in a single tap.
- **Automatic Completion & Surah Rollover:** When playback reaches **≥ 98%** or triggers `ended`, the current Surah is added to `completedFiles` and the saved bookmark automatically advances to `00:00` of the next Surah in natural numeric order.
- **Searchable Surah Playlist (Grid + Collapsible Drawer):** Filter by **All**, **In Progress**, or **Completed**, view per-Surah partial progress bars, and manually toggle completion checkmarks.

### Read-Along Study Controls
- **Pitch-Preserved Playback Speed:** Quick presets for `0.75x`, `0.85x`, `1.0x`, and `1.25x` with `video.preservesPitch = true` so beginners can slow down brisk reciters without voice distortion.
- **Quick Rewind (`-10s`):** Instantly jumps back 10 seconds to repeat a missed word, Tajweed rule, or ayah.
- **A-B Verse Loop:** Mark a start point (`A`) and end point (`B`) to continuously loop a challenging passage for memorization or Tajweed practice—rendered visually with `A`/`B` pin markers and a highlighted gold band on the seek timeline.
- **Screen Wake Lock:** Uses `navigator.wakeLock.request('screen')` during active playback (and automatically re-acquires when returning to the tab) so the screen never dims or sleeps while the student's hands are off the device.
- **Distraction-Free Light Mode:** Warm parchment canvas and deep emerald-teal accents with zero external font/CDN calls, keeping the on-screen Arabic script as the visual focal point.

### Offline PWA Support
- **Installable Web App:** Includes a Web App Manifest (`manifest.webmanifest`) and an offline-first Service Worker (`sw.js`) that caches the app shell while never intercepting local `blob:` video streams.
- **Memory-Safe Local Playback:** Always calls `URL.revokeObjectURL()` whenever switching Surahs or leaving the player to prevent RAM leaks on multi-hour videos.

---

## System Workflow

```mermaid
flowchart TD
    A[Local Quran Video Folder on PC] --> B[Open App & Grant Read-Only Folder Access]
    B --> C{Saved Bookmark in localStorage?}
    C -- Yes --> D[Continue Reading Hero Card<br/>Last Surah + Timestamp + Progress Bar]
    C -- No --> E[Browse Naturally Sorted Surah Playlist<br/>Start any Surah from 00:00]
    D -->|Single Click: requestPermission + play with -3s buffer| F[Read-Along Video Player]
    E --> F
    F --> G[Background Auto-Save Engine<br/>pause · 5s timeupdate · visibilitychange · pagehide]
    F --> H{Reached >= 98% or Ended?}
    H -- Yes --> I[Mark Surah Completed & Auto-Advance to 00:00 of Next Surah]
    H -- No / Paused / Closed --> J[Lock Exact Timestamp in localStorage for Next Session]
```

---

## Recommended Video Folder Naming

No database or manifest file is required. Place your `.mp4` (H.264/AAC recommended; `.webm`, `.m4v`, `.mov`, `.mkv`, and `.ogv` are also recognized) videos in any local folder using a numeric prefix:

```text
/Quran-Videos/
├── 001_Al-Fatihah.mp4
├── 002_Al-Baqarah.mp4
├── 003_Ali-Imran.mp4
└── ...
```

- **Natural Sorting:** Filenames are sorted using `localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })`, ensuring `2_Al-Baqarah.mp4` always appears before `10_Yunus.mp4`.
- **Automatic Title Parsing:** Leading numbers (`001_`, `02 - `, etc.) are cleanly separated into a Surah badge (`001`) and readable title (`Al-Fatihah`).

---

## Progress Storage & Auto-Save Engine

### Core State Schema (`localStorage`)
Primary bookmark state is stored under `quran_read_along_progress_v1`:

```json
{
  "reciterId": "default",
  "fileName": "002_Al-Baqarah.mp4",
  "timestamp": 842.5,
  "duration": 3600.0,
  "playbackRate": 1.0,
  "completedFiles": ["001_Al-Fatihah.mp4"],
  "updatedAt": 1766420000000
}
```

A companion per-file map (`quran_read_along_file_progress_v1`) stores `{ timestamp, duration, updatedAt }` for every opened Surah so the playlist drawer and grid display accurate partial progress bars even after switching Surahs.

### Multi-Trigger Auto-Save
Because students frequently close a laptop lid or switch tabs without clicking pause, progress is persisted across four triggers:
1. **`pause` event:** Immediate save whenever playback is paused.
2. **Throttled `timeupdate`:** Periodic save every **5 seconds** during active playback.
3. **`visibilitychange` (`hidden`):** Emergency save when switching tabs or minimizing the browser.
4. **`pagehide` / unmount:** Final synchronous save right before the window or tab closes.

### Local Folder Handle (`IndexedDB`)
- Database: `quran-read-along-db` → Object Store: `handles` → Key: `videoLibraryDirectory`
- Persists the structured-cloneable `FileSystemDirectoryHandle` across browser restarts.

---

## Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `Space` | Play / Pause recitation |
| `←` / `→` | Seek backward / forward 5 seconds |
| `R` or `J` | Quick Rewind 10 seconds |
| `A` or `[` | Set A-B Verse Loop start point (A) |
| `B` or `]` | Set A-B Verse Loop end point (B) and start looping |
| `Esc` | Clear active A-B Verse Loop |
| `M` | Mute / Unmute audio |
| `F` | Toggle Fullscreen (keeps custom read-along controls accessible) |
| `?` | Open / Close Keyboard Shortcuts guide |

---

## Browser Compatibility

| Browser | Folder Access Mode | Persistent One-Click Reconnect | Screen Wake Lock |
| :--- | :--- | :--- | :--- |
| **Chrome / Edge / Brave (Desktop)** | File System Access API (`showDirectoryPicker`) | Yes (via IndexedDB) | Yes |
| **Firefox / Safari** | Standard folder picker fallback (`<input webkitdirectory>`) | Re-select folder per session | Supported in modern versions |

> **Note:** Both the File System Access API and Service Workers require a secure context (`https://` in production or `http://localhost` during local development). Hosting on Vercel provides HTTPS automatically.

---

## Project Structure

```text
quran-read-along-player/
├── index.html                           # App entry & PWA metadata
├── vercel.json                          # Vite framework & PWA cache headers (/sw.js, manifest)
├── vite.config.ts                       # Vite bundler configuration
├── public/
│   ├── manifest.webmanifest             # PWA manifest (standalone mode, theme & icons)
│   ├── sw.js                            # Offline-first app shell Service Worker
│   ├── icon.svg                         # Vector app icon
│   ├── icon-192.png                     # 192×192 maskable PWA icon
│   └── icon-512.png                     # 512×512 maskable PWA icon
└── src/
    ├── main.tsx                         # React entry & production Service Worker registration
    ├── App.tsx                          # App orchestration (Hero, Playlist, Player, Rollover)
    ├── index.css                        # Warm parchment & deep emerald offline design system
    ├── types/
    │   ├── index.ts                     # Core domain types (VideoTrack, ReadingProgress, ABLoop)
    │   └── fileSystemAccess.d.ts        # Strict DOM typings for File System Access & pitch APIs
    ├── storage/
    │   ├── handleDb.ts                  # IndexedDB persistence for FileSystemDirectoryHandle
    │   └── progressStore.ts             # localStorage progress schema, -3s rewind & 98% rollover
    ├── utils/
    │   ├── fileSystem.ts                # Directory scanner, webkitdirectory fallback, Blob URLs
    │   └── format.ts                    # Natural sorting, Surah name parser, time formatters
    ├── hooks/
    │   ├── useMediaLibrary.ts           # Folder connection, permission hydration, track listing
    │   ├── useWakeLock.ts               # Screen Wake Lock API with tab-return re-acquisition
    │   ├── useKeyboardShortcuts.ts      # Global hands-free keyboard navigation
    │   └── usePwaInstall.ts             # beforeinstallprompt handler for one-click PWA install
    └── components/
        ├── Header.tsx                   # Top navigation, offline badge, folder chip & install CTA
        ├── ContinueReadingHero.tsx      # One-tap resume card with progress bar & -3s buffer info
        ├── FolderConnectCard.tsx        # Onboarding, permission reconnect & file naming guide
        ├── SurahLibraryGrid.tsx         # Home Surah index with search, filters & progress bars
        ├── ReadAlongPlayer.tsx          # Video stage, scrubber, A-B loop, speed, -10s & wake lock
        ├── PlaylistDrawer.tsx           # Collapsible side drawer during active playback
        └── KeyboardShortcutsModal.tsx   # Accessible keyboard shortcut reference dialog
```

---

## Running Locally

### Prerequisites
- Node.js 18+ (tested on Node 24)

### Development
```bash
git clone https://github.com/musajubril/quran-read-along-player.git
cd quran-read-along-player
npm install
npm run dev
```
Open `http://localhost:5173` in Chrome or Edge, click **Open Quran Videos Folder**, and select your local folder of numbered Quran `.mp4` videos.

### Production Build & Offline PWA Preview
```bash
npm run build
npm run preview
```
The production build runs strict TypeScript checking (`tsc -b`) followed by Vite bundling (`vite build`) and enables the Service Worker in `public/sw.js` for 100% offline reloads.

---

## Roadmap

- **Phase 1 (Complete):** Local folder selection with natural sorting, HTML5 video player, Continue Reading hero card, IndexedDB handle persistence, multi-trigger auto-save, 3-second rewind buffer, ≥98% Surah rollover, and Screen Wake Lock.
- **Phase 2 (Complete):** Pitch-preserved speed presets (`0.75x`–`1.25x`), `-10s` quick rewind, A-B verse loop with timeline markers, keyboard shortcuts, searchable Surah playlist drawer, and installable offline PWA.
- **Phase 3 (Planned):** Multiple reciter profiles with independent bookmarks, optional local Node.js Wi-Fi streaming server for phones/tablets, and optional cloud sync.
