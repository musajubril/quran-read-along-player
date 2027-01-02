import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clapperboard,
  Clock,
  Download,
  ImagePlus,
  Loader2,
  Minus,
  Play,
  Plus,
  Share2,
  Sparkles,
  Square,
  Upload,
  X,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  ARABIC_FONT_OPTIONS,
  type ArabicFontId,
} from '../data/arabicFonts';
import {
  getReelDimensions,
  REEL_THEMES,
  VIRAL_PASSAGE_PRESETS,
  type ReelAspectRatio,
  type ReelThemeId,
} from '../data/reelThemes';
import {
  FEATURED_RECITERS,
  fetchSurahDetail,
  getReciterById,
} from '../services/quranApi';
import type { QuranAyah, SurahSummary } from '../types/quran';
import { formatTime } from '../utils/format';
import {
  exportQuranReel,
  type ExportedReelResult,
  type ExportProgress,
} from '../utils/reelExporter';
import {
  renderReelFrame,
  type ReelAyahSegment,
  type ReelRenderOptions,
} from '../utils/reelRenderer';
import { ReciterCombobox } from './ReciterCombobox';

interface ReelStudioProps {
  surahs: SurahSummary[];
  defaultReciterId: string;
  arabicFont: ArabicFontId;
  onArabicFontChange: (font: ArabicFontId) => void;
  onAudioPlaybackStart?: () => void;
}

const MAX_CLIP_AYAHS = 20;

export const ReelStudio: React.FC<ReelStudioProps> = ({
  surahs,
  defaultReciterId,
  arabicFont,
  onArabicFontChange,
  onAudioPlaybackStart,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const exportedBoxRef = useRef<HTMLDivElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewPreloadRef = useRef<HTMLAudioElement | null>(null);
  const previewAyahIdxRef = useRef<number>(0);
  const previewUsedFallbackRef = useRef<boolean>(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Passage defaults to Surah Ash-Shu'ara 26:88-93 ("A Sound Heart")
  const [surahNumber, setSurahNumber] = useState<number>(26);
  const [startAyah, setStartAyah] = useState<number>(88);
  const [endAyah, setEndAyah] = useState<number>(93);
  const [startDraft, setStartDraft] = useState<string>('88');
  const [endDraft, setEndDraft] = useState<string>('93');
  const [reciterId, setReciterId] = useState<string>(defaultReciterId);
  const [themeId, setThemeId] = useState<ReelThemeId>('rainy-midnight');
  const [aspectRatio, setAspectRatio] = useState<ReelAspectRatio>('9:16');
  const [showTranslation, setShowTranslation] = useState<boolean>(true);
  const [showTransliteration, setShowTransliteration] = useState<boolean>(false);
  const [showReciterCredit, setShowReciterCredit] = useState<boolean>(true);
  const [scrimOpacity, setScrimOpacity] = useState<number>(0.48);
  const [customImage, setCustomImage] = useState<HTMLImageElement | null>(null);
  const [customImageName, setCustomImageName] = useState<string | null>(null);

  // Loaded Surah text state
  const [surahAyahs, setSurahAyahs] = useState<QuranAyah[]>([]);
  const [surahEnglishName, setSurahEnglishName] = useState<string>("Ash-Shu'ara");
  const [isLoadingText, setIsLoadingText] = useState<boolean>(true);
  const [textError, setTextError] = useState<string | null>(null);

  // Interactive audio preview state (HTML5 <audio> for instant playback on iPhone + silent-switch support)
  const [isLoadingPreviewAudio, setIsLoadingPreviewAudio] = useState<boolean>(false);
  const [isPlayingPreview, setIsPlayingPreview] = useState<boolean>(false);
  const [previewDurationSec, setPreviewDurationSec] = useState<number | null>(null);
  const [previewAyahIndex, setPreviewAyahIndex] = useState<number>(0);
  const previewAyahTimeRef = useRef<number>(0);
  const previewAyahDurRef = useRef<number>(0);

  // Export state
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportedUrl, setExportedUrl] = useState<string | null>(null);
  const [exportedMeta, setExportedMeta] = useState<ExportedReelResult | null>(null);
  const [exportedFileName, setExportedFileName] = useState<string>('quran-reel.mp4');
  const [shareHint, setShareHint] = useState<string | null>(null);

  const isIosDevice = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const isAppleTouch =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return isAppleTouch;
  }, []);

  const supportsFileShare = useMemo(() => {
    return (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function'
    );
  }, []);

  const selectedSurahSummary = useMemo(
    () => surahs.find((s) => s.number === surahNumber) ?? null,
    [surahs, surahNumber]
  );
  const maxAyahInSurah = selectedSurahSummary?.numberOfAyahs ?? 227;

  // Keep text drafts synchronized whenever startAyah / endAyah change programmatically
  useEffect(() => {
    setStartDraft(String(startAyah));
  }, [startAyah]);

  useEffect(() => {
    setEndDraft(String(endAyah));
  }, [endAyah]);

  const applyRange = useCallback(
    (rawStart: number, rawEnd: number, surahMax: number) => {
      const nextStart = Math.max(1, Math.min(surahMax, Math.floor(rawStart) || 1));
      const maxAllowedEnd = Math.min(surahMax, nextStart + MAX_CLIP_AYAHS - 1);
      const nextEnd = Math.max(
        nextStart,
        Math.min(maxAllowedEnd, Math.floor(rawEnd) || nextStart)
      );
      setStartAyah(nextStart);
      setEndAyah(nextEnd);
      setStartDraft(String(nextStart));
      setEndDraft(String(nextEnd));
    },
    []
  );

  const commitStartDraft = useCallback(
    (valueStr: string) => {
      const parsed = parseInt(valueStr, 10);
      if (Number.isNaN(parsed)) {
        setStartDraft(String(startAyah));
        return;
      }
      const nextStart = Math.max(1, Math.min(maxAyahInSurah, parsed));
      const nextEnd =
        endAyah < nextStart
          ? Math.min(maxAyahInSurah, nextStart + 4)
          : Math.min(endAyah, nextStart + MAX_CLIP_AYAHS - 1);
      applyRange(nextStart, nextEnd, maxAyahInSurah);
    },
    [startAyah, endAyah, maxAyahInSurah, applyRange]
  );

  const commitEndDraft = useCallback(
    (valueStr: string) => {
      const parsed = parseInt(valueStr, 10);
      if (Number.isNaN(parsed)) {
        setEndDraft(String(endAyah));
        return;
      }
      const nextEnd = Math.max(1, Math.min(maxAyahInSurah, parsed));
      if (nextEnd < startAyah) {
        // If user entered an end ayah smaller than start, shift start down cleanly
        applyRange(nextEnd, nextEnd, maxAyahInSurah);
      } else {
        applyRange(startAyah, nextEnd, maxAyahInSurah);
      }
    },
    [startAyah, endAyah, maxAyahInSurah, applyRange]
  );

  // Stop HTML5 audio preview cleanly
  const stopAudioPreview = useCallback(() => {
    const audio = previewAudioRef.current;
    if (audio) {
      audio.onplaying = null;
      audio.onended = null;
      audio.onerror = null;
      audio.ontimeupdate = null;
      audio.onloadedmetadata = null;
      audio.pause();
      audio.src = '';
    }
    if (previewPreloadRef.current) {
      previewPreloadRef.current.src = '';
    }
    previewAyahIdxRef.current = 0;
    previewAyahTimeRef.current = 0;
    previewAyahDurRef.current = 0;
    setPreviewAyahIndex(0);
    setIsLoadingPreviewAudio(false);
    setIsPlayingPreview(false);
  }, []);

  useEffect(() => {
    return () => {
      stopAudioPreview();
      abortControllerRef.current?.abort();
    };
  }, [stopAudioPreview]);

  // Revoke previous exported blob URL when replaced or unmounted
  useEffect(() => {
    return () => {
      if (exportedUrl) URL.revokeObjectURL(exportedUrl);
    };
  }, [exportedUrl]);

  // Load Surah Arabic + Transliteration + Translation
  useEffect(() => {
    let cancelled = false;
    setIsLoadingText(true);
    setTextError(null);
    stopAudioPreview();
    setPreviewDurationSec(null);

    async function load() {
      try {
        const detail = await fetchSurahDetail(surahNumber, reciterId);
        if (cancelled) return;
        setSurahAyahs(detail.ayahs);
        setSurahEnglishName(detail.surah.englishName);
        setIsLoadingText(false);
      } catch (err) {
        if (cancelled) return;
        setTextError(
          err instanceof Error ? err.message : 'Unable to load Surah verses for clip studio.'
        );
        setIsLoadingText(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [surahNumber, reciterId, stopAudioPreview]);

  // Reset audio preview whenever range changes
  useEffect(() => {
    stopAudioPreview();
    setPreviewDurationSec(null);
  }, [startAyah, endAyah, stopAudioPreview]);

  const clampedStart = Math.max(1, Math.min(startAyah, maxAyahInSurah));
  const clampedEnd = Math.max(
    clampedStart,
    Math.min(endAyah, Math.min(maxAyahInSurah, clampedStart + MAX_CLIP_AYAHS - 1))
  );

  const selectedAyahs = useMemo(
    () =>
      surahAyahs.filter(
        (a) => a.numberInSurah >= clampedStart && a.numberInSurah <= clampedEnd
      ),
    [surahAyahs, clampedStart, clampedEnd]
  );

  // Estimate duration from Arabic character count (~13 chars/sec avg murattal pace)
  const estimatedDurationSec = useMemo(() => {
    if (previewDurationSec !== null) return previewDurationSec;
    if (selectedAyahs.length === 0) return 0;
    return selectedAyahs.reduce(
      (sum, a) => sum + Math.max(3.8, a.arabicText.length / 13.5) + 0.35,
      0.6
    );
  }, [previewDurationSec, selectedAyahs]);

  // Synthetic segment timeline used for smooth live Canvas preview
  const activeSegments = useMemo<ReelAyahSegment[]>(() => {
    let cursor = 0;
    return selectedAyahs.map((ayah) => {
      const dur = Math.max(4, ayah.arabicText.length / 13.5);
      const seg: ReelAyahSegment = {
        ayah,
        startSec: cursor,
        endSec: cursor + dur,
      };
      cursor += dur;
      return seg;
    });
  }, [selectedAyahs]);

  const reciter = useMemo(() => getReciterById(reciterId), [reciterId]);

  const renderOptions = useMemo<ReelRenderOptions>(
    () => ({
      surahName: surahEnglishName,
      startAyah: clampedStart,
      endAyah: clampedEnd,
      reciterName: reciter.englishName,
      themeId,
      arabicFont,
      aspectRatio,
      showTranslation,
      showTransliteration,
      showReciterCredit,
      customImage,
      scrimOpacity,
    }),
    [
      surahEnglishName,
      clampedStart,
      clampedEnd,
      reciter.englishName,
      themeId,
      arabicFont,
      aspectRatio,
      showTranslation,
      showTransliteration,
      showReciterCredit,
      customImage,
      scrimOpacity,
    ]
  );

  // Continuous live Canvas preview loop
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const { width, height } = getReelDimensions(aspectRatio);
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const loopStart = performance.now();

    const draw = (now: number) => {
      const totalDur =
        activeSegments.length > 0
          ? Math.max(1, activeSegments[activeSegments.length - 1].endSec)
          : Math.max(1, estimatedDurationSec);

      let timeSec: number;
      if (isPlayingPreview && activeSegments.length > 0) {
        const seg =
          activeSegments[Math.min(previewAyahIndex, activeSegments.length - 1)];
        const segDur = Math.max(0.5, seg.endSec - seg.startSec);
        const audioDur = previewAyahDurRef.current;
        const frac =
          audioDur > 0
            ? Math.min(0.99, previewAyahTimeRef.current / audioDur)
            : 0;
        timeSec = seg.startSec + frac * segDur;
      } else {
        timeSec = ((now - loopStart) / 1000) % totalDur;
      }

      renderReelFrame(ctx, width, height, activeSegments, totalDur, timeSec, renderOptions);
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [
    aspectRatio,
    activeSegments,
    estimatedDurationSec,
    isPlayingPreview,
    previewAyahIndex,
    renderOptions,
  ]);

  const handleApplyPreset = (presetId: string) => {
    const preset = VIRAL_PASSAGE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSurahNumber(preset.surahNumber);
    setStartAyah(preset.startAyah);
    setEndAyah(preset.endAyah);
    if (themeId !== 'custom-image') {
      setThemeId(preset.recommendedTheme);
    }
  };

  const handleCustomImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setCustomImage(img);
      setCustomImageName(file.name);
      setThemeId('custom-image');
      URL.revokeObjectURL(url);
    };
    img.src = url;
    e.target.value = '';
  };

  /**
   * Native HTML5 <audio> preview — plays Ayah 1 in <300ms on iPhone Safari,
   * works even when the iPhone side silent switch is ON, and never hangs on decodeAudioData.
   */
  const playPreviewAtIndex = useCallback(
    (idx: number) => {
      const ayah = selectedAyahs[idx];
      if (!ayah) {
        stopAudioPreview();
        return;
      }

      if (!previewAudioRef.current) {
        previewAudioRef.current = new Audio();
        previewAudioRef.current.preload = 'auto';
      }
      const audio = previewAudioRef.current;

      previewAyahIdxRef.current = idx;
      previewUsedFallbackRef.current = false;
      previewAyahTimeRef.current = 0;

      const startSec = ayah.audioStartSec ?? 0;
      const endSec = ayah.audioEndSec;
      previewAyahDurRef.current =
        endSec !== undefined ? Math.max(0.5, endSec - startSec) : 0;
      setPreviewAyahIndex(idx);

      let advancedSegment = false;

      audio.onloadedmetadata = () => {
        if (startSec > 0 && Math.abs(audio.currentTime - startSec) > 0.45) {
          audio.currentTime = startSec;
        }
        if (endSec !== undefined) {
          previewAyahDurRef.current = Math.max(0.5, endSec - startSec);
        } else if (Number.isFinite(audio.duration)) {
          previewAyahDurRef.current = audio.duration;
        }
      };
      audio.ontimeupdate = () => {
        if (endSec !== undefined) {
          previewAyahTimeRef.current = Math.max(0, audio.currentTime - startSec);
          previewAyahDurRef.current = Math.max(0.5, endSec - startSec);
          if (!advancedSegment && !audio.paused && audio.currentTime >= endSec - 0.08) {
            advancedSegment = true;
            if (idx + 1 < selectedAyahs.length) {
              playPreviewAtIndex(idx + 1);
            } else {
              stopAudioPreview();
            }
          }
        } else {
          previewAyahTimeRef.current = audio.currentTime;
          if (Number.isFinite(audio.duration)) {
            previewAyahDurRef.current = audio.duration;
          }
        }
      };
      audio.onplaying = () => {
        setIsLoadingPreviewAudio(false);
        setIsPlayingPreview(true);
      };
      audio.onended = () => {
        if (advancedSegment) return;
        advancedSegment = true;
        if (idx + 1 < selectedAyahs.length) {
          playPreviewAtIndex(idx + 1);
        } else {
          stopAudioPreview();
        }
      };
      audio.onerror = () => {
        if (!previewUsedFallbackRef.current) {
          previewUsedFallbackRef.current = true;
          const everyAyahMatch = ayah.audioUrl.match(
            /^https:\/\/everyayah\.com\/data\/.+\/(\d{6})\.mp3$/
          );
          const surahMatch = ayah.audioUrl.match(/\/(\d{3})\.mp3$/);
          if (ayah.audioStartSec !== undefined && surahMatch) {
            audio.src = `/api/audio-proxy?reciter=${encodeURIComponent(reciterId)}&surah=${parseInt(surahMatch[1], 10)}`;
          } else {
            const codeParam = everyAyahMatch ? `&code=${everyAyahMatch[1]}` : '';
            audio.src = `/api/audio-proxy?reciter=${encodeURIComponent(reciterId)}&ayah=${ayah.number}${codeParam}`;
          }
          audio.load();
          void audio.play().catch(() => {
            stopAudioPreview();
            setExportError('Unable to stream preview audio for this reciter. Try another reciter.');
          });
          return;
        }
        stopAudioPreview();
        setExportError('Unable to preview audio for this selection. Please check your connection.');
      };

      // If same full-Surah MP3 is already loaded, seek cleanly without reloading
      if (audio.src === ayah.audioUrl && audio.readyState >= 1) {
        if (Math.abs(audio.currentTime - startSec) > 0.45) {
          audio.currentTime = startSec;
        }
        void audio.play().catch(() => {
          stopAudioPreview();
          setExportError('Tap Preview with Audio again to start audio playback.');
        });
        return;
      }

      audio.src = ayah.audioUrl;
      audio.load();
      void audio.play().catch(() => {
        stopAudioPreview();
        setExportError('Tap Preview with Audio again to start audio playback.');
      });

      // Preload next ayah silently for smooth transitions (only for per-ayah URLs)
      const nextAyah = selectedAyahs[idx + 1];
      if (nextAyah && nextAyah.audioUrl !== ayah.audioUrl) {
        if (!previewPreloadRef.current) {
          previewPreloadRef.current = new Audio();
          previewPreloadRef.current.preload = 'auto';
        }
        previewPreloadRef.current.src = nextAyah.audioUrl;
      }
    },
    [selectedAyahs, reciterId, stopAudioPreview]
  );

  const handleToggleAudioPreview = () => {
    if (isPlayingPreview || isLoadingPreviewAudio) {
      stopAudioPreview();
      return;
    }
    if (selectedAyahs.length === 0) return;

    setExportError(null);
    setIsLoadingPreviewAudio(true);
    onAudioPlaybackStart?.();
    // Start synchronously inside the user's tap gesture for immediate iOS playback
    playPreviewAtIndex(0);
  };

  const handleExportVideo = async () => {
    if (selectedAyahs.length === 0) return;
    stopAudioPreview();
    onAudioPlaybackStart?.();
    setExportError(null);
    setIsExporting(true);
    setExportProgress({
      stage: 'fetching',
      percent: 1,
      message: 'Starting export...',
    });

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const result = await exportQuranReel(
        selectedAyahs,
        reciterId,
        renderOptions,
        (prog) => setExportProgress(prog),
        controller.signal
      );

      if (exportedUrl) URL.revokeObjectURL(exportedUrl);
      const url = URL.createObjectURL(result.blob);
      const safeName = surahEnglishName.replace(/[^a-z0-9-]+/gi, '-').toLowerCase();
      const fileName = `quran-${safeName}-${clampedStart}-${clampedEnd}.${result.extension}`;

      setExportedUrl(url);
      setExportedMeta(result);
      setExportedFileName(fileName);
      setPreviewDurationSec(result.durationSec);
      setShareHint(null);

      // Scroll the ready video & Save/Share actions clearly into view (especially on mobile)
      window.setTimeout(() => {
        exportedBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);

      // On desktop & Android, auto-trigger file download immediately.
      // On iPhone/iPad, programmatic async a.click() is often dropped or buried in Files -> Downloads;
      // guide the user to tap the fresh-gesture "Save to Photos / Share" button instead.
      if (!isIosDevice) {
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } catch (err) {
      if (!(err instanceof Error && err.message === 'Export cancelled.')) {
        setExportError(
          err instanceof Error ? err.message : 'Failed to export video clip.'
        );
      }
    } finally {
      setIsExporting(false);
      abortControllerRef.current = null;
    }
  };

  const handleShareOrSaveToPhotos = async () => {
    if (!exportedMeta || !exportedUrl) return;
    setShareHint(null);

    // Strip codec parameters from MIME (iOS canShare rejects "video/mp4;codecs=...")
    const cleanMime = exportedMeta.extension === 'mp4' ? 'video/mp4' : 'video/webm';
    const file = new File([exportedMeta.blob], exportedFileName, { type: cleanMime });

    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        // Share ONLY the file (without text/url) so iOS Share Sheet keeps "Save Video" visible
        await navigator.share({
          files: [file],
        });
        setShareHint('Shared! If you tapped “Save Video”, check your Photos app.');
        return;
      } catch (err) {
        // User simply dismissed the share sheet — no error needed
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }

    // Fallback: fresh-gesture direct download
    const a = document.createElement('a');
    a.href = exportedUrl;
    a.download = exportedFileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setShareHint(
      isIosDevice
        ? 'Saved to your iPhone Files app → Downloads folder.'
        : `Downloaded ${exportedFileName}.`
    );
  };

  const durationTone =
    estimatedDurationSec >= 30 && estimatedDurationSec <= 95
      ? 'duration-pill-ideal'
      : estimatedDurationSec > 95
        ? 'duration-pill-long'
        : 'duration-pill-short';

  return (
    <section className="reel-studio" aria-label="Quran Social Media Reel Studio">
      {/* Studio Header */}
      <div className="reel-studio-header">
        <div>
          <div className="reel-eyebrow">
            <Clapperboard size={13} />
            <span>Quran Reel Studio · 9:16 Social Clip Generator</span>
          </div>
          <h1 className="section-heading">Create Synced Quran Reels & Status Clips</h1>
          <p className="section-subheading">
            Pick a Surah passage, choose any of our {FEATURED_RECITERS.length} reciters and
            background art, preview live,
            and export a ready-to-share MP4 video for WhatsApp Status, Instagram Reels, TikTok, or
            Shorts.
          </p>
        </div>
      </div>

      {/* Curated Viral Passage Presets */}
      <div className="reel-presets-bar">
        <span className="reel-presets-label">
          <Sparkles size={13} /> Quick Presets:
        </span>
        {VIRAL_PASSAGE_PRESETS.map((preset) => {
          const isSelected =
            surahNumber === preset.surahNumber &&
            clampedStart === preset.startAyah &&
            clampedEnd === preset.endAyah;
          return (
            <button
              key={preset.id}
              type="button"
              className={`reel-preset-chip ${isSelected ? 'reel-preset-chip-active' : ''}`}
              onClick={() => handleApplyPreset(preset.id)}
            >
              <span>{preset.label}</span>
              <span className="reel-preset-ref">{preset.subtitle}</span>
            </button>
          );
        })}
      </div>

      {/* Main Split Studio */}
      <div className="reel-studio-grid">
        {/* Left: Controls Panel */}
        <div className="reel-controls-card">
          {/* 1. Passage Selector */}
          <div className="reel-field-group">
            <h2 className="reel-group-title">1. Quran Passage</h2>

            <div className="reel-field">
              <span className="dash-editor-label">Surah</span>
              <Select
                value={String(surahNumber)}
                onValueChange={(val) => {
                  const num = Number(val);
                  const found = surahs.find((s) => s.number === num);
                  const maxA = found?.numberOfAyahs ?? 7;
                  setSurahNumber(num);
                  applyRange(1, Math.min(maxA, 5), maxA);
                }}
              >
                <SelectTrigger className="w-full" aria-label="Select Surah for clip">
                  <SelectValue placeholder="Choose Surah" />
                </SelectTrigger>
                <SelectContent>
                  {surahs.map((s) => (
                    <SelectItem key={s.number} value={String(s.number)}>
                      {String(s.number).padStart(3, '0')} · {s.englishName} ({s.numberOfAyahs}{' '}
                      Ayahs)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="reel-ayah-range-row">
              <div className="reel-field">
                <label className="dash-editor-label" htmlFor="reel-start-ayah">
                  Start Ayah (1–{maxAyahInSurah})
                </label>
                <div className="ayah-stepper-control">
                  <button
                    type="button"
                    className="btn-secondary ayah-step-btn"
                    disabled={clampedStart <= 1}
                    onClick={() =>
                      applyRange(clampedStart - 1, Math.min(clampedEnd, clampedStart - 1 + MAX_CLIP_AYAHS - 1), maxAyahInSurah)
                    }
                    aria-label="Decrease start ayah"
                  >
                    <Minus size={15} />
                  </button>
                  <Input
                    id="reel-start-ayah"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    className="text-center font-semibold"
                    value={startDraft}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/[^\d]/g, '');
                      setStartDraft(digits);
                    }}
                    onBlur={() => commitStartDraft(startDraft)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.currentTarget.blur();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn-secondary ayah-step-btn"
                    disabled={clampedStart >= maxAyahInSurah}
                    onClick={() => {
                      const nextS = Math.min(maxAyahInSurah, clampedStart + 1);
                      applyRange(nextS, Math.max(nextS, clampedEnd), maxAyahInSurah);
                    }}
                    aria-label="Increase start ayah"
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>

              <div className="reel-field">
                <label className="dash-editor-label" htmlFor="reel-end-ayah">
                  End Ayah<span className="reel-end-hint"> (max {MAX_CLIP_AYAHS} ayahs)</span>
                </label>
                <div className="ayah-stepper-control">
                  <button
                    type="button"
                    className="btn-secondary ayah-step-btn"
                    disabled={clampedEnd <= clampedStart}
                    onClick={() => applyRange(clampedStart, clampedEnd - 1, maxAyahInSurah)}
                    aria-label="Decrease end ayah"
                  >
                    <Minus size={15} />
                  </button>
                  <Input
                    id="reel-end-ayah"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    className="text-center font-semibold"
                    value={endDraft}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/[^\d]/g, '');
                      setEndDraft(digits);
                    }}
                    onBlur={() => commitEndDraft(endDraft)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.currentTarget.blur();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn-secondary ayah-step-btn"
                    disabled={
                      clampedEnd >= Math.min(maxAyahInSurah, clampedStart + MAX_CLIP_AYAHS - 1)
                    }
                    onClick={() => applyRange(clampedStart, clampedEnd + 1, maxAyahInSurah)}
                    aria-label="Increase end ayah"
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>
            </div>

            <div className={`duration-pill ${durationTone}`}>
              <Clock size={13} />
              <span>
                {previewDurationSec !== null ? 'Exact duration: ' : 'Est. duration: '}
                <strong>{formatTime(estimatedDurationSec)}</strong> · {selectedAyahs.length}{' '}
                {selectedAyahs.length === 1 ? 'ayah' : 'ayahs'}
                {estimatedDurationSec >= 30 && estimatedDurationSec <= 95
                  ? ' (Ideal 0:30–1:30 Reels length)'
                  : estimatedDurationSec > 95
                    ? ' (Longer than 1:30 — consider fewer ayahs)'
                    : ' (Short clip — add ayahs for 1:00–1:30)'}
              </span>
            </div>
          </div>

          {/* 2. Reciter Selector */}
          <div className="reel-field-group">
            <h2 className="reel-group-title">2. Reciter Voice</h2>
            <ReciterCombobox
              value={reciterId}
              onValueChange={setReciterId}
              preferredSide="bottom"
              align="start"
              showArabicInTrigger
              className="w-full"
              ariaLabel="Select Reciter for clip"
              placeholder="Search or choose reciter"
            />
          </div>

          {/* 3. Background Art */}
          <div className="reel-field-group">
            <div className="reel-group-header">
              <h2 className="reel-group-title">3. Background Art</h2>
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus size={14} />
                <span>Upload Image</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={handleCustomImageUpload}
              />
            </div>

            <div className="theme-swatches-grid">
              {REEL_THEMES.map((t) => {
                const selected = themeId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={`theme-swatch ${selected ? 'theme-swatch-active' : ''}`}
                    onClick={() => {
                      if (t.id === 'custom-image' && !customImage) {
                        fileInputRef.current?.click();
                      } else {
                        setThemeId(t.id);
                      }
                    }}
                  >
                    <span
                      className="theme-swatch-preview"
                      style={{ background: t.previewGradient }}
                    >
                      {t.id === 'custom-image' && <Upload size={14} color="#fff" />}
                    </span>
                    <span className="theme-swatch-name">{t.name}</span>
                  </button>
                );
              })}
            </div>

            {themeId === 'custom-image' && customImage && (
              <div className="scrim-control-row">
                <span className="dash-editor-label">
                  Background Darkness ({Math.round(scrimOpacity * 100)}%) · {customImageName}
                </span>
                <input
                  type="range"
                  min={0.1}
                  max={0.85}
                  step={0.05}
                  value={scrimOpacity}
                  onChange={(e) => setScrimOpacity(Number(e.target.value))}
                  className="w-full accent-[#1c4e4f]"
                />
              </div>
            )}
          </div>

          {/* 4. Format, Arabic Font & Overlays */}
          <div className="reel-field-group">
            <h2 className="reel-group-title">4. Aspect Ratio, Arabic Font & Overlays</h2>

            <div className="reel-field">
              <span className="dash-editor-label">Arabic Script Font</span>
              <Select
                value={arabicFont}
                onValueChange={(v) => onArabicFontChange(v as ArabicFontId)}
              >
                <SelectTrigger className="w-full" aria-label="Arabic Font for Reel">
                  <SelectValue placeholder="Choose Arabic Font" />
                </SelectTrigger>
                <SelectContent>
                  {ARABIC_FONT_OPTIONS.map((font) => (
                    <SelectItem key={font.id} value={font.id}>
                      <span className="flex items-center justify-between gap-3">
                        <span>{font.label}</span>
                        <span
                          style={{ fontFamily: font.cssFamily }}
                          className="text-sm text-muted-foreground"
                          dir="rtl"
                          lang="ar"
                        >
                          {font.arabicSample}
                        </span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="filter-tabs" role="tablist" aria-label="Video Aspect Ratio">
              {(
                [
                  ['9:16', '9:16 Reels / Status'],
                  ['1:1', '1:1 Square'],
                  ['16:9', '16:9 YouTube'],
                ] as Array<[ReelAspectRatio, string]>
              ).map(([ratio, label]) => (
                <button
                  key={ratio}
                  type="button"
                  role="tab"
                  aria-selected={aspectRatio === ratio}
                  className={`filter-tab ${aspectRatio === ratio ? 'filter-tab-active' : ''}`}
                  onClick={() => setAspectRatio(ratio)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="reel-toggles-row">
              <button
                type="button"
                className={`btn-sm ${showTranslation ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setShowTranslation((v) => !v)}
              >
                English Translation
              </button>
              <button
                type="button"
                className={`btn-sm ${showTransliteration ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setShowTransliteration((v) => !v)}
              >
                Transliteration
              </button>
              <button
                type="button"
                className={`btn-sm ${showReciterCredit ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setShowReciterCredit((v) => !v)}
              >
                Reciter Credit
              </button>
            </div>
          </div>
        </div>

        {/* Right: Live Preview Stage & Export Actions */}
        <div className="reel-preview-col">
          <div className="reel-preview-card">
            <div
              className={`reel-canvas-frame reel-aspect-${aspectRatio.replace(':', '-')}`}
            >
              {isLoadingText ? (
                <div className="mushaf-loading">
                  <div className="spinner" />
                  <span>Loading verses...</span>
                </div>
              ) : (
                <canvas ref={previewCanvasRef} className="reel-preview-canvas" />
              )}
            </div>

            {textError && (
              <div className="inline-alert" role="alert">
                <AlertCircle size={15} />
                <span>{textError}</span>
              </div>
            )}

            {exportError && (
              <div className="inline-alert" role="alert">
                <AlertCircle size={15} />
                <span>{exportError}</span>
              </div>
            )}

            {/* Preview & Export Action Buttons */}
            <div className="reel-export-actions">
              <button
                type="button"
                className="btn-secondary"
                disabled={isLoadingText || isExporting}
                onClick={handleToggleAudioPreview}
              >
                {isLoadingPreviewAudio ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : isPlayingPreview ? (
                  <Square size={15} fill="currentColor" />
                ) : (
                  <Play size={15} fill="currentColor" />
                )}
                <span>
                  {isLoadingPreviewAudio
                    ? 'Loading Audio...'
                    : isPlayingPreview
                      ? 'Stop Preview'
                      : 'Preview with Audio'}
                </span>
              </button>

              {isExporting ? (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => abortControllerRef.current?.abort()}
                >
                  <X size={15} />
                  <span>Cancel Export</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-continue"
                  disabled={isLoadingText || selectedAyahs.length === 0}
                  onClick={() => void handleExportVideo()}
                >
                  <Download size={18} />
                  <span>Export Video (.mp4)</span>
                </button>
              )}
            </div>

            {/* Live Export Progress */}
            {isExporting && exportProgress && (
              <div className="reel-export-progress">
                <div className="hero-progress-labels">
                  <span>{exportProgress.message}</span>
                  <span>{exportProgress.percent}%</span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill progress-fill-emerald"
                    style={{ width: `${exportProgress.percent}%` }}
                  />
                </div>
              </div>
            )}

            {/* Exported Video Result Box */}
            {exportedUrl && exportedMeta && !isExporting && (
              <div ref={exportedBoxRef} className="reel-exported-box">
                <div className="reel-exported-top">
                  <span className="completed-pill">
                    <CheckCircle2 size={13} /> Clip Ready (
                    {(exportedMeta.blob.size / (1024 * 1024)).toFixed(1)} MB ·{' '}
                    {formatTime(exportedMeta.durationSec)} · .{exportedMeta.extension.toUpperCase()})
                  </span>
                </div>

                <div className="reel-save-actions">
                  {(isIosDevice || supportsFileShare) && (
                    <button
                      type="button"
                      className="btn-continue btn-sm"
                      onClick={() => void handleShareOrSaveToPhotos()}
                    >
                      <Share2 size={15} />
                      <span>
                        {isIosDevice
                          ? 'Save to Photos / Share'
                          : 'Share Video'}
                      </span>
                    </button>
                  )}

                  <a
                    href={exportedUrl}
                    download={exportedFileName}
                    className="btn-secondary btn-sm"
                    onClick={() => {
                      if (isIosDevice) {
                        setShareHint(
                          'Downloaded to your iPhone Files app → Downloads folder.'
                        );
                      }
                    }}
                  >
                    <Download size={14} />
                    <span>
                      {isIosDevice
                        ? `Save to Files (.${exportedMeta.extension})`
                        : 'Download Again'}
                    </span>
                  </a>
                </div>

                {isIosDevice && (
                  <p className="reel-ios-hint">
                    <strong>iPhone tip:</strong> Tap <strong>Save to Photos / Share</strong> →{' '}
                    <strong>Save Video</strong> to put it directly in your Photos app (or share
                    straight to WhatsApp). <em>Save to Files</em> stores it in the{' '}
                    <strong>Files app → Downloads</strong>.
                  </p>
                )}

                {shareHint && (
                  <p className="reel-share-status" role="status">
                    {shareHint}
                  </p>
                )}

                <video
                  src={exportedUrl}
                  controls
                  playsInline
                  className="reel-result-video"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
