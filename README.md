# Quran Read-Along Player

> **Live App:** [https://quran-read-along-player.vercel.app](https://quran-read-along-player.vercel.app)
> **Tech Stack:** React 19 · TypeScript · Vite 6 · Tailwind CSS v4 · shadcn/ui (Radix Select & Input) · Supabase (Auth + Postgres RLS) · Web Push (VAPID) · WebCodecs + mp4-muxer · AlQuran.cloud API · File System Access API · IndexedDB · Screen Wake Lock API · PWA

A **distraction-free Quran read-along player** built for Quran students and educators—combining two complete reading experiences in one lightweight PWA:

1. **Personal Dashboard, Hasanat Engine, Cloud Sync & Night Sunnah Routine:** Track authentic daily/weekly/monthly/all-time **Hasanat** (10 per Arabic letter recited, diacritics excluded), **Daily Reading Streak**, a **30-Day Consistency & Missed-Days Calendar**, a guided **Before-Sleep Sunnah Verses** reader (Ayatul Kursi, Last 2 of Al-Baqarah, Three Quls with 3× repeat tracking, Al-Mulk, and As-Sajdah) with its own **Night Sunnah Streak**, **Supabase Auth + Cloud Sync**, **Bedtime Web Push Reminders** (VAPID + `.ics` calendar export), **PWA Soft Focus Lock-In**, and **Light / Dark Mode**.
2. **Quran Reel Studio *(9:16 Social Media MP4 Clip Generator)*:** Select any Surah passage (with curated viral presets like *Ash-Shu'ara 26:88–93*), pick any of 16 reciters and **5 Quranic Arabic calligraphy fonts** (*Amiri Quran, Scheherazade New, Noto Naskh Arabic, Lateef, Aref Ruqaa*), choose from 5 animated artistic themes or upload your own background art, preview live with synced audio, and export a genuine **`.mp4` (H.264 + AAC)** via hardware-accelerated WebCodecs + `mp4-muxer` ready for WhatsApp Status, Instagram Reels, TikTok, or YouTube Shorts.
3. **Built-In Quran & Reciters Mode *(Instant — No Downloads Required)*:** Browse all **114 Surahs** in crisp **Arabic Uthmani script** with **5 Arabic calligraphy font choices**, adjustable font sizes (`S`/`M`/`L`/`XL`), toggleable **Latin Transliteration** and **Sahih International English Translation**, pick from **16 renowned reciters**, and read along with live ayah-by-ayah audio highlighting, auto-scroll, A-B ayah looping, and automatic progress resume.
4. **Local Videos Mode *(100% Offline — Zero Hosting Cost)*:** Play locally stored audio-visual Quran `.mp4` read-along videos directly from your PC drive via the **File System Access API** and **IndexedDB** with zero cloud uploads, one-click folder unlock, and a 3-second rewind buffer on resume.

---

## Why This Exists

- Students who want to start reading immediately shouldn't have to download gigabytes of video files first—they can open the live web app, pick a Surah and reciter (Alafasy, Al-Husary, As-Sudais, Maher Al Muaiqly, Abdul Basit, etc.), and study right away.
- Educators and solo learners who already own large offline `.mp4` Quran video libraries (tens of gigabytes across 114 Surahs) need a zero-cost, 100% offline player that tracks Khatam progress, supports A-B verse looping, and remembers exact timestamps across sessions.

---

## Key Features

### 1. Built-In Quran & Reciters Mode
- **All 114 Surahs Ready Instantly:** Powered by the open, zero-auth **AlQuran.cloud API (`api.alquran.cloud/v1`)** and **Islamic Network Audio CDN (`cdn.islamic.network`)**.
- **16 Curated Arabic Reciters:** Mishary Rashid Alafasy, Mahmoud Khalil Al-Husary, Al-Husary (Mujawwad), Abdurrahmaan As-Sudais, Maher Al Muaiqly, Abdul Basit Abdus Samad, Abu Bakr Ash-Shaatree, Saood Ash-Shuraym, Ali Al-Hudhaify, Muhammad Ayyoub, Muhammad Jibreel, Abdullah Basfar, Ahmed Al-Ajamy, Hani Ar-Rifai, Ibrahim Al-Akhdar, and Ayman Sowaid.
- **Synced Arabic Uthmani Mushaf View:**
  - Ornate Surah header + centered Bismillah banner (`بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ`) with traditional Arabic-Indic verse numerals (`﴿١﴾`, `﴿٢﴾`, ...).
  - Live illuminated **active Ayah highlighting** and toggleable **Auto-Scroll** synchronized to the reciter's ayah-by-ayah MP3 stream (with background next-ayah preloading and automatic 64kbps fallback).
  - Click any Ayah to jump straight to it; toggle **Transliteration** and **English Translation** independently; adjust Arabic font size (`S` / `M` / `L` / `XL`).
- **A-B Ayah Memorization Loop:** Set Start (`A`) and End (`B`) on any single Ayah (`A = B`) or range of Ayahs (`A..B`) to repeat continuously for Hifz or Tajweed practice.
- **Offline Text Caching:** Surah directory and opened Surah Arabic/English texts are cached in `localStorage` and the PWA Service Worker for instant reload.

### 2. Local Videos Mode (100% Offline)
- **Zero-Backend Local Playback:** Reads `.mp4`, `.webm`, `.m4v`, `.mov`, and `.mkv` files directly from your drive using `window.showDirectoryPicker` (with `<input webkitdirectory>` fallback for Firefox/Safari).
- **Persistent Folder Handle (IndexedDB):** Stores your `FileSystemDirectoryHandle` in IndexedDB and ties `requestPermission({ mode: 'read' })` and `video.play()` to the same **Continue Reading** click.
- **Natural 3-Second Rewind Buffer:** Automatically seeks to `Math.max(0, savedTimestamp - 3)` on resume so students catch the recitation rhythm smoothly.
- **Memory-Safe Streaming:** Revokes Blob Object URLs (`URL.revokeObjectURL()`) whenever switching Surahs or leaving the player to prevent RAM leaks.
- **End-of-Video Rollover:** Marks a Surah completed at **≥ 98%** or `ended` and auto-advances to `00:00` of the next naturally sorted Surah.

### 3. Shared Student Study Tools
- **One-Tap "Continue Reading" Hero Card:** Always highlights your last read Surah, exact Ayah or timestamp, progress bar, reciter/speed, and relative time.
- **Pitch-Preserved Playback Speed:** `0.75x`, `0.85x`, `1.0x`, and `1.25x` with `preservesPitch = true`.
- **Quick Rewind / Replay:** `-10s` rewind in Local Videos mode; one-tap `Replay Ayah` in Built-In Quran mode.
- **Screen Wake Lock:** Keeps your display awake (`navigator.wakeLock.request('screen')`) during active playback and re-acquires automatically when returning to the tab.
- **Searchable Surah Index & Completion Tracking:** Filter by All, Meccan/Medinan, In Progress, or Completed, with overall Khatam progress bars.
- **Installable Offline PWA:** Web App Manifest + Service Worker (`public/sw.js`).

---

## System Architecture & Workflow

```mermaid
flowchart TD
    A[Open Quran Read-Along Player] --> B{Choose Mode}
    B -- Quran & Reciters --> C[AlQuran.cloud API + Local Cache<br/>114 Surahs · Uthmani Script · 16 Reciters]
    B -- Local Videos --> D[Local PC Folder via File System Access API<br/>Handle Persisted in IndexedDB]
    C --> E{Saved Bookmark?}
    D --> E
    E -- Yes --> F[Continue Reading Hero Card<br/>One-Tap Resume]
    E -- No --> G[Browse Searchable Surah Playlist]
    F --> H[Synced Read-Along Player<br/>Speed · A-B Loop · Replay · Wake Lock]
    G --> H
    H --> I[Multi-Trigger Auto-Save Engine<br/>Ayah Change · Pause · 5s Tick · visibilitychange · pagehide]
    H --> J{Surah Finished?}
    J -- Yes --> K[Mark Completed & Auto-Advance to Next Surah]
    J -- No --> L[Lock Exact Position in localStorage]
```

---

## Local Video Folder Naming Convention (Local Videos Mode)

Place numbered video files in any local folder—no database or config file needed:

```text
/Quran-Videos/
├── 001_Al-Fatihah.mp4
├── 002_Al-Baqarah.mp4
├── 003_Ali-Imran.mp4
└── ...
```

Files are automatically sorted with natural numeric sorting (`localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })`), so `2_Al-Baqarah.mp4` always appears before `10_Yunus.mp4`.

---

## Storage & Auto-Save Schema

### Built-In Quran Progress (`localStorage` → `quran_builtin_progress_v1`)
```json
{
  "reciterId": "ar.alafasy",
  "surahNumber": 2,
  "surahEnglishName": "Al-Baqara",
  "surahArabicName": "سُورَةُ البَقَرَةِ",
  "ayahNumberInSurah": 255,
  "totalAyahs": 286,
  "playbackRate": 1,
  "showTransliteration": true,
  "showTranslation": true,
  "arabicFontSize": "md",
  "completedSurahs": [1],
  "updatedAt": 1766420000000
}
```

### Local Video Progress (`localStorage` → `quran_read_along_progress_v1`)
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

### Auto-Save Triggers
1. **Ayah transition / `pause` event:** Immediate save.
2. **Throttled `timeupdate` (Local Videos):** Every 5 seconds during playback.
3. **`visibilitychange` (`hidden`) & `pagehide`:** Emergency synchronous save if the user switches tabs, minimizes, or closes the window.

---

## Keyboard Shortcuts

| Key | Built-In Quran Mode | Local Videos Mode |
| :--- | :--- | :--- |
| `Space` | Play / Pause recitation | Play / Pause video |
| `←` / `→` | Previous / Next Ayah | Seek backward / forward 5s |
| `R` or `J` | Replay current Ayah from start | Quick Rewind 10 seconds |
| `A` / `[` | Set A-B Loop start Ayah | Set A-B Loop start timestamp |
| `B` / `]` | Set A-B Loop end Ayah | Set A-B Loop end timestamp |
| `Esc` | Clear active A-B Loop | Clear active A-B Loop |
| `M` | Mute / Unmute | Mute / Unmute |
| `F` | — | Toggle Fullscreen |
| `?` | Toggle Shortcuts guide | Toggle Shortcuts guide |

---

## Project Structure

```text
quran-read-along-player/
├── index.html                             # Entry HTML & PWA metadata
├── vercel.json                            # Vite framework & PWA Service Worker headers
├── vite.config.ts                         # Vite build config
├── public/
│   ├── manifest.webmanifest               # PWA manifest (standalone, icons, theme)
│   ├── sw.js                              # Offline app shell + AlQuran.cloud JSON cache
│   ├── icon.svg / icon-192.png / icon-512.png
└── src/
    ├── main.tsx                           # React root & production SW registration
    ├── App.tsx                            # Dual-mode orchestration (Quran & Local Videos)
    ├── index.css                          # Warm parchment & deep emerald Mushaf theme
    ├── types/
    │   ├── index.ts                       # Local video & shared playback types
    │   ├── quran.ts                       # Surah, Ayah, Reciter & Quran progress types
    │   └── fileSystemAccess.d.ts          # Strict DOM typings for File System Access & pitch
    ├── services/
    │   └── quranApi.ts                    # AlQuran.cloud client, 16 reciters & text cache
    ├── storage/
    │   ├── handleDb.ts                    # IndexedDB store for FileSystemDirectoryHandle
    │   ├── progressStore.ts               # Local video bookmark & -3s rewind store
    │   └── quranProgressStore.ts          # Built-in Quran progress & preference store
    ├── utils/
    │   ├── fileSystem.ts                  # Directory scanner, webkitdirectory fallback, Blobs
    │   └── format.ts                      # Natural sorting, Surah name parser, time formatters
    ├── hooks/
    │   ├── useMediaLibrary.ts             # Local folder handle lifecycle & permissions
    │   ├── useWakeLock.ts                 # Screen Wake Lock with visibility re-acquire
    │   ├── useKeyboardShortcuts.ts        # Keyboard controls for Local Videos mode
    │   └── usePwaInstall.ts               # Native PWA installation prompt handler
    └── components/
        ├── Header.tsx                     # Mode switcher (Quran & Reciters / Local Videos)
        ├── QuranContinueHero.tsx          # Continue Reading hero card (Built-In Quran)
        ├── QuranSurahBrowser.tsx          # Reciter bar + searchable 114-Surah grid
        ├── QuranReadAlongPlayer.tsx       # Synced Arabic Mushaf + reciter audio + A-B loop
        ├── QuranSurahDrawer.tsx           # Collapsible 114-Surah navigation drawer
        ├── ContinueReadingHero.tsx        # Continue Reading hero card (Local Videos)
        ├── FolderConnectCard.tsx          # Local folder onboarding & permission reconnect
        ├── SurahLibraryGrid.tsx           # Local video library grid & completion filters
        ├── ReadAlongPlayer.tsx            # Local HTML5 video stage, scrubber & A-B loop
        ├── PlaylistDrawer.tsx             # Collapsible local video playlist drawer
        └── KeyboardShortcutsModal.tsx     # Mode-aware keyboard shortcut reference
```

---

## Running Locally

```bash
git clone https://github.com/musajubril/quran-read-along-player.git
cd quran-read-along-player
npm install
npm run dev
```

Open `http://localhost:5173`:
- **Quran & Reciters** mode loads all 114 Surahs immediately — pick a reciter and click any Surah to read and listen.
- Switch to **Local Videos** in the top navigation bar to connect a local folder of numbered `.mp4` read-along videos.

### Production Build & Preview
```bash
npm run build
npm run preview
```
