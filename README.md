# Quran Read-Along Player

> **Live App:** [https://quran-read-along-player.vercel.app](https://quran-read-along-player.vercel.app)  
> **Tech Stack:** React 19 · TypeScript · Vite 6 · Tailwind CSS v4 · shadcn/ui (Radix Select & Input) · Supabase (Auth + Postgres RLS) · `adhan` (Offline Global Prayer Times) · Web Push (VAPID) · WebCodecs + `mp4-muxer` + `mediabunny` WASM AAC · AlQuran.cloud, EveryAyah & MP3Quran Audio · jsDelivr Tafsir API · QuranCDN · Screen Wake Lock API · PWA

A **distraction-free, mobile-first Quran read-along PWA** built for everyday Quran reading, memorization (*Hifz*), reflection (*Tadabbur*), and sharing — combining **three focused experiences** in one installable web app:

1. **Dashboard, Hasanat Engine, 5 Daily Prayers & Complete Sunnah Routines:** Track daily, weekly, monthly, and all-time **Hasanat** (10 per Arabic letter recited, diacritics excluded), log all **5 Daily Fard Prayers** with a strict **1-hour or 1.5-hour On-Time Prayer Streak**, open the **Complete Post-Salat Adhkar & Tasbih Reader** right after each prayer, follow **Before-Sleep Bedtime Duas** and prayer-time-aware **Daily, Weekly Jumu'ah & Night Sunnah Routines**, sync across devices with **Supabase Auth**, set **Bedtime Duas Web Push Reminders**, and start distraction-free **Focus Lock-In** sessions.
2. **Quran & Reciters *(All 114 Surahs · 48 Verified Reciters · Background Listening · Tafsir & Seerah)*:** Read or listen to all 114 Surahs in crisp **Uthmani Arabic script** across **5 Quranic calligraphy fonts**, keep listening seamlessly via the **Floating Background Mini-Player** (with native lock-screen & earphone **Media Session** controls) when browsing other tabs, search and switch between **48 verified verse-by-verse reciters** with instant autocomplete, practice with **Repeat After Me (*Talqin*) Mode** and **A-B Ayah Looping**, open the **Tafsir & Prophetic Context Drawer** (*Tafsir*, *Why Revealed / Asbab al-Nuzul*, and *Life of the Prophet ﷺ* Seerah timeline), and browse Surahs in Mushaf or **Chronological Revelation Order**.
3. **Quran Reel Studio *(9:16 Social Media MP4 Clip Generator)*:** Pick any Surah passage (or curated viral presets), choose from all **48 reciters**, **5 Arabic calligraphy fonts**, and animated artistic themes or custom uploaded background art, preview live with synced audio, and export a genuine **`.mp4` (H.264 + AAC)** right in your browser — with native **iPhone "Save to Photos / Share"** support via the iOS Share Sheet for WhatsApp Status, Instagram Reels, TikTok, or YouTube Shorts.

---

## Key Features

### 1. Built-In Quran & 48 Searchable Reciters
- **All 114 Surahs Ready Instantly:** Powered by **AlQuran.cloud (`api.alquran.cloud/v1`)**, **Islamic Network Audio CDN**, **EveryAyah**, and **MP3Quran timestamp-synced Surahs** (with offline text & timing caching in `localStorage` and the PWA Service Worker).
- **48 Verified Verse-by-Verse Reciters with Instant Autocomplete:** Search by English name, surname, Arabic name, or style (`Murattal`, `Mujawwad`, `Teaching (Muallim)`, `Tajweed Study`, `Warsh`, `Al-Bazzi · Ibn Kathir`) from any reciter picker without endless scrolling. Includes Mishary Rashid Alafasy, Al-Husary (Murattal, Muallim & Mujawwad), As-Sudais, Maher Al Muaiqly, Yasser Al-Dosari, Al-Minshawi (Murattal & Mujawwad), Abdul Basit (Murattal, Mujawwad & Warsh), Saad Al-Ghamdi, Nasser Al-Qatami, Ali Al-Hudhaify, Salah Bukhatir, Okasha Kameny (Al-Bazzi), Ali Jaber, Fares Abbad, Salah Al-Budair, Abdullah Al-Juhany, Abdul Muhsin Al-Qasim, Khalid Al-Qahtani, Saood Ash-Shuraym, Abu Bakr Ash-Shaatree, Ayman Sowaid, and more.
- **Synced Uthmani Mushaf Experience:**
  - Ornate Surah header, centered Bismillah banner, and traditional Arabic-Indic verse numerals (`﴿١﴾`, `﴿٢﴾`, ...).
  - **5 Quranic Arabic Fonts:** *Amiri Quran*, *Scheherazade New*, *Noto Naskh Arabic*, *Lateef*, and *Aref Ruqaa*, plus 4 font sizes (`S` / `M` / `L` / `XL`).
  - Live illuminated **active Ayah highlighting**, toggleable **Auto-Scroll**, independent **Transliteration** and **English Translation** toggles, and tap-any-ayah jump.
- **Background Listening & Floating Mini-Player:** Backing out of a Surah or switching to Dashboard or Reels keeps Quran recitation playing seamlessly via a floating Mini-Player bar (with Play/Pause, Prev/Next Ayah, progress track, tap-to-expand, and OS lock-screen/earphone **Media Session API** controls), while continuing to save bookmarks and credit Hasanat automatically.
- **Learning & Memorization Tools:**
  - **Repeat After Me (*Talqin*) Mode:** Recites each verse twice (configurable repeats and default `0.75x` study pace) with an interactive student recitation pause so learners can repeat aloud.
  - **A-B Ayah Memorization Loop:** Mark a start (`A`) and end (`B`) ayah (single verse or range) to repeat continuously.
  - **Persistent Pitch-Preserved Playback Speed:** `0.75x`, `0.85x`, `1.0x`, and `1.25x` with `preservesPitch = true` preserved across every verse transition.
  - **Screen Wake Lock:** Keeps your display awake while reading and re-acquires automatically when returning to the app.

### 2. Authentic Tafsir, *Asbab al-Nuzul* & Life of the Prophet ﷺ
- **3-Tab Tafsir & Context Sheet** accessible on every ayah across the Quran Reader and all Sunnah Readers:
  1. **Tafsir (5 Authentic Editions):** Switch between *Al-Mukhtasar (Concise)*, *Tafsir Ibn Kathir*, *Ma'arif al-Qur'an*, *Tafsir al-Jalalayn*, and Arabic *Tafsir As-Sa'di* (cached offline after first view).
  2. **Why Revealed (*Asbab al-Nuzul*):** Shows authentic historical occasions of revelation by Imam Al-Wahidi alongside the Surah's background overview from QuranCDN.
  3. **Life of the Prophet ﷺ (Seerah Timeline):** Maps every Surah (`#1` to `#114`) to its chronological revelation order and Prophetic era (*Early Makkah*, *Years of Persecution*, *Year of Sorrow & Isra'*, *Building Madinah*, or *Final Years*).
- **Chronological Surah Browser:** Toggle between standard Mushaf order (`1–114`) and chronological revelation order with era filters.

### 3. Dashboard, 5 Daily Prayers Streak, Hasanat Engine & Complete Sunnah Adhkar
- **5 Daily Fard Prayers Tracker & Strict On-Time Streak:** Uses our offline global prayer-time engine (`adhan`) to show exact local **Fajr, Dhuhr, Asr, Maghrib, and Isha** times with a live countdown inside your configurable **1-hour or 1.5-hour On-Time Window**. Missing a prayer window resets the on-time streak immediately (while still allowing honest late logging).
- **Complete Post-Fard Adhkar & Tasbih Reader:** Guided step-by-step remembrance right after every obligatory prayer — *Astaghfirullah* (×3), *Allahumma Antas-Salam*, *Tawhid & Reliance*, *Allahumma a'inni 'ala dhikrika*, **Tasbih Fatimah** (*SubhanAllah* ×33, *Alhamdulillah* ×33, *Allahu Akbar* ×33, 100th *Tahleel*), **Ayat al-Kursi**, **Three Quls** (with synced reciter audio), plus Fajr/Maghrib special adhkar — with a tactile tap-anywhere Tasbih counter and haptic feedback.
- **Before-Sleep Bedtime Duas & Smart Push Reminders:** Complete authentic Bedtime Duas (*Bismika Allahumma amootu wa ahyaa*, *Bismika Rabbi wada'tu janbi*, *Allahumma qini 'adhabaka* ×3, Bedtime Tasbih 33/33/34, and *Allahumma aslamtu nafsi ilayka*) flowing straight into Night Sunnah Quran verses. Web Push notifications & `.ics` reminders include the opening bedtime dua and deep-link directly into `/?view=bedtime-duas` (plus automatic local bedtime launch when open).
- **Authentic Hasanat Calculation:** Counts actual Arabic letters recited per completed ayah (excluding diacritics/tashkeel and verse markers) and multiplies by 10 (`1 letter = 10 hasanat`), tracking Today, Week, Month, and All-Time totals plus a 30-day consistency calendar.
- **Prayer-Time-Aware Sunnah Routines (Global Offline Engine via `adhan`):**
  - **Night Sunnah (Strictly Maghrib → Fajr):** Automatically appears after your local Maghrib prayer and hides at Fajr. Includes Bedtime Duas, Ayatul Kursi, Last 2 verses of Al-Baqarah, Three Quls (3× tracking), Surah Al-Mulk, and Surah As-Sajdah, with confetti celebration and Night Streak tracking.
  - **Weekly Jumu'ah Sunnah (Thu Maghrib → Fri Maghrib):** Guided Surah Al-Kahf routine with its own Jumu'ah Streak.
  - **Daily Sunnah Routines:** Full Post-Fard Adhkar, Morning/Evening Three Quls (3×), Al-Kafirun & Al-Ikhlas (Fajr & Maghrib Sunnah), Last 10 verses of Al-Imran upon waking, and Surah Al-Ikhlas × 10 anytime.
- **Cloud Sync, Reminders & Focus Mode:**
  - **Supabase Auth + Postgres RLS Sync:** Sync Hasanat logs, streaks, bookmarks, reciter preferences, and reminder settings across devices.
  - **Bedtime Web Push Reminders (VAPID)** + downloadable `.ics` calendar reminders.
  - **PWA Focus Lock-In Overlay:** Timed distraction-free reading sessions directly into your bookmark or Night Sunnah.
  - **Native Mobile App UI + Light / Dark Mode:** Bottom navigation bar (`Home`, `Quran`, `Reels`), fullscreen mobile readers, bottom sheets, and system-aware theme toggle.

### 4. Quran Reel Studio (9:16 Social Clip Generator)
- Pick any Surah and Ayah range (up to 20 ayahs) or use quick presets (e.g., *Ash-Shu'ara 26:88–93*).
- Choose any of the **48 reciters** via autocomplete, pick any of the **5 Arabic fonts**, customize overlays (translation, transliteration, reciter credit), and select animated themes or upload your own background image.
- **Client-Side MP4 Export Across Desktop, Android & iPhone:** Uses hardware-accelerated **WebCodecs (H.264 + AAC)** via `mp4-muxer` on Chrome/Edge/Android, and automatically switches to hardware H.264 + lazy-loaded **WASM AAC (`@mediabunny/aac-encoder` via `mediabunny`)** on **iPhone / iOS Safari 16.4+** so every exported iPhone MP4 includes crisp AAC audio (avoiding WebKit's silent `MediaRecorder` bug).
- **Instant iPhone Audio Preview & Native Save/Share:** Live audio preview uses native HTML5 `<audio>` streaming (plays in under a second even when the iPhone silent switch is on), and one-tap **Save to Photos / Share** opens the native iOS Share Sheet (*Save Video* straight to iPhone Photos or share directly to WhatsApp), alongside **Save to Files (.mp4)**.

---

## System Workflow

```mermaid
flowchart TD
    A[Open Quran Read-Along PWA] --> B{Choose Tab}
    B -- Dashboard --> C[Hasanat Stats · Streaks · 30-Day Calendar<br/>Prayer-Time Daily, Jumu'ah & Night Sunnah]
    B -- Quran & Reciters --> D[114 Surahs · Mushaf or Chronological Order<br/>47 Searchable Reciters]
    B -- Reel Studio --> E[Pick Passage, Reciter, Font & Art<br/>Client-Side 9:16 MP4 Export & iOS Share]
    C --> F[Guided Sunnah Reader + Celebration]
    D --> G[Synced Mushaf Player<br/>Repeat After Me · A-B Loop · Tafsir & Seerah]
    F --> H[Auto-Save + Hasanat Credit + Optional Cloud Sync]
    G --> H
```

---

## Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `Space` | Play / Pause recitation |
| `←` / `→` | Previous / Next Ayah |
| `R` | Replay current Ayah from start |
| `A` / `B` | Mark A-B Ayah loop start / end |
| `Esc` | Clear active A-B Ayah loop |
| `M` | Mute / Unmute audio |
| `?` | Show or hide keyboard shortcuts guide |

---

## Project Structure

```text
quran-read-along-player/
├── index.html                           # Entry HTML, Google Arabic fonts & PWA metadata
├── vercel.json                          # Vercel SPA rewrites, API routes & SW headers
├── vite.config.ts                       # Vite config + local /api/audio-proxy middleware
├── api/
│   ├── audio-proxy.ts                   # CORS proxy for Islamic Network CDN & EveryAyah
│   └── push/                            # VAPID Web Push subscribe, test & scheduled cron
├── public/
│   ├── manifest.webmanifest             # Installable PWA manifest
│   ├── sw.js                            # Offline cache + Push notification handler
│   └── icon.svg / icon-192.png / icon-512.png
└── src/
    ├── App.tsx                          # App orchestration (Dashboard, Quran, Reels)
    ├── index.css                        # Warm parchment & deep emerald light/dark theme
    ├── data/
    │   ├── arabicFonts.ts               # 5 Quranic Arabic calligraphy font definitions
    │   ├── nightSunnah.ts               # Before-sleep Sunnah passages
    │   ├── sunnahAdhkar.ts              # Complete Post-Fard Adhkar & Bedtime Duas decks
    │   ├── sunnahRoutines.ts            # Daily & Weekly Jumu'ah Sunnah routine specs
    │   ├── seerahTimeline.ts            # 114 Surah chronological orders & Seerah eras
    │   └── reelThemes.ts                # Reel Studio visual themes & viral presets
    ├── services/
    │   ├── quranApi.ts                  # AlQuran.cloud, EveryAyah & MP3Quran client (48 reciters)
    │   ├── tafsirApi.ts                 # 5 Tafsir editions, Asbab al-Nuzul & Surah info
    │   ├── prayerTimes.ts               # Offline global prayer-time calculator (adhan)
    │   ├── cloudSync.ts                 # Supabase Auth & two-way Postgres sync
    │   └── pushNotifications.ts         # Web Push subscription & .ics export helpers
    ├── storage/
    │   ├── dashboardStore.ts            # Hasanat logs, streaks & Sunnah completion store
    │   └── quranProgressStore.ts        # Active Surah/Ayah bookmark & reader preferences
    ├── hooks/
    │   ├── usePrayerTimes.ts            # Live prayer window tracker (Maghrib–Fajr, Jumu'ah)
    │   ├── useRepeatAfterMe.ts          # Talqin repeat-after-me playback state machine
    │   ├── useWakeLock.ts               # Screen Wake Lock with visibility re-acquire
    │   ├── useTheme.ts                  # Light / dark theme persistence
    │   └── usePwaInstall.ts             # Native PWA installation prompt handler
    └── components/
        ├── Header.tsx / MobileBottomNav.tsx
        ├── DashboardView.tsx / FiveDailyPrayersCard.tsx / DailySunnahSection.tsx / PrayerTimesBar.tsx
        ├── AdhkarDeckReader.tsx         # Guided Post-Fard Adhkar & Bedtime Duas + Tasbih counter
        ├── QuranContinueHero.tsx / QuranSurahBrowser.tsx / QuranSurahDrawer.tsx
        ├── QuranReadAlongPlayer.tsx / NightSunnahReader.tsx / SunnahRoutineReader.tsx
        ├── ReciterCombobox.tsx          # Searchable autocomplete picker for 47 reciters
        ├── TafsirContextSheet.tsx       # 3-tab Tafsir, Asbab al-Nuzul & Seerah drawer
        ├── RepeatAfterMeBar.tsx / NightSunnahCelebrationModal.tsx
        ├── ReelStudio.tsx               # Live 9:16 canvas preview & MP4 export/share
        ├── AuthModal.tsx / FocusLockOverlay.tsx / KeyboardShortcutsModal.tsx
        └── ui/                          # shadcn/ui Input & Select primitives
```

---

## Running Locally

```bash
git clone https://github.com/musajubril/quran-read-along-player.git
cd quran-read-along-player
npm install
npm run dev
```

Open `http://localhost:5173`. Everything works out of the box with local browser storage; optional Supabase cloud sync and Web Push reminders can be enabled via `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`).

### Production Build & Preview
```bash
npm run build
npm run preview
```
