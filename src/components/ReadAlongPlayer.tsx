import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Keyboard,
  ListVideo,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { useWakeLock } from '../hooks/useWakeLock';
import { ALLOWED_SPEEDS, COMPLETION_THRESHOLD } from '../storage/progressStore';
import type { ABLoopState, PlaybackSpeed, VideoTrack } from '../types';
import { createTrackObjectUrl } from '../utils/fileSystem';
import { formatRemaining, formatTime } from '../utils/format';

interface ReadAlongPlayerProps {
  track: VideoTrack;
  trackIndex: number;
  totalTracks: number;
  /** Seek position (already adjusted with 3-second rewind buffer on resume) */
  initialTimestamp: number;
  /** Incrementing nonce to trigger fresh seek/play even on same track */
  playbackSessionId: number;
  autoPlayOnLoad: boolean;
  playbackRate: PlaybackSpeed;
  isCompleted: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  onPlaybackRateChange: (rate: PlaybackSpeed) => void;
  onSaveProgress: (fileName: string, timestamp: number, duration: number, reason: string) => void;
  onReachCompletion: (track: VideoTrack, duration: number) => void;
  onTrackEnded: (track: VideoTrack, duration: number) => void;
  onSelectPrev: () => void;
  onSelectNext: () => void;
  onTogglePlaylist: () => void;
  onToggleShortcutsModal: () => void;
  onBackHome: () => void;
}

const AUTOSAVE_INTERVAL_MS = 5000;

export const ReadAlongPlayer: React.FC<ReadAlongPlayerProps> = ({
  track,
  trackIndex,
  totalTracks,
  initialTimestamp,
  playbackSessionId,
  autoPlayOnLoad,
  playbackRate,
  isCompleted,
  hasPrev,
  hasNext,
  onPlaybackRateChange,
  onSaveProgress,
  onReachCompletion,
  onTrackEnded,
  onSelectPrev,
  onSelectNext,
  onTogglePlaylist,
  onToggleShortcutsModal,
  onBackHome,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoadingMedia, setIsLoadingMedia] = useState<boolean>(true);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(initialTimestamp);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSeeking, setIsSeeking] = useState(false);

  const [loop, setLoop] = useState<ABLoopState>({ a: null, b: null, active: false });
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [lastSavedLabel, setLastSavedLabel] = useState<string | null>(null);

  // Refs for synchronous access inside event listeners & emergency unload handlers
  const lastAutosaveAtRef = useRef<number>(0);
  const completionFiredRef = useRef<boolean>(false);
  const pendingSeekRef = useRef<number>(initialTimestamp);
  const shouldAutoPlayRef = useRef<boolean>(autoPlayOnLoad);
  const toastTimerRef = useRef<number | null>(null);
  const trackRef = useRef<VideoTrack>(track);
  trackRef.current = track;

  const wakeLock = useWakeLock(isPlaying);

  const showToast = useCallback((message: string) => {
    setStatusToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setStatusToast(null);
      toastTimerRef.current = null;
    }, 1800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const persistNow = useCallback(
    (reason: string) => {
      const video = videoRef.current;
      if (!video) return;
      const t = video.currentTime;
      const d = Number.isFinite(video.duration) ? video.duration : 0;
      if (!Number.isFinite(t)) return;
      lastAutosaveAtRef.current = Date.now();
      onSaveProgress(trackRef.current.fileName, t, d, reason);
      setLastSavedLabel(`Saved ${formatTime(t)}`);
    },
    [onSaveProgress]
  );

  // Create and revoke Blob Object URL whenever track changes (prevents RAM leaks)
  useEffect(() => {
    let cancelled = false;
    let activeObjectUrl: string | null = null;

    setIsLoadingMedia(true);
    setLoadError(null);
    setIsPlaying(false);
    setLoop({ a: null, b: null, active: false });
    completionFiredRef.current = false;
    pendingSeekRef.current = initialTimestamp;
    shouldAutoPlayRef.current = autoPlayOnLoad;
    setCurrentTime(initialTimestamp);
    setDuration(0);

    async function loadTrack() {
      try {
        const { url } = await createTrackObjectUrl(track);
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        activeObjectUrl = url;
        setVideoUrl(url);
        setIsLoadingMedia(false);
      } catch (err) {
        if (cancelled) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Could not read this video file from your local folder.'
        );
        setIsLoadingMedia(false);
      }
    }

    void loadTrack();

    return () => {
      cancelled = true;
      if (activeObjectUrl) {
        URL.revokeObjectURL(activeObjectUrl);
      }
    };
  }, [track, playbackSessionId, initialTimestamp, autoPlayOnLoad]);

  // Apply playback rate and preserve pitch whenever speed or video changes
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.defaultPlaybackRate = playbackRate;
    video.playbackRate = playbackRate;
    video.preservesPitch = true;
    video.mozPreservesPitch = true;
    video.webkitPreservesPitch = true;
  }, [playbackRate, videoUrl]);

  // Emergency auto-save on tab hide / minimize / window close
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        persistNow('visibilitychange');
      }
    };

    const handlePageHide = () => {
      persistNow('pagehide');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      persistNow('unmount');
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [persistNow]);

  // Fullscreen change listener
  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;
    const dur = Number.isFinite(video.duration) ? video.duration : 0;
    setDuration(dur);

    // Ensure pitch preservation and speed immediately on metadata load
    video.defaultPlaybackRate = playbackRate;
    video.playbackRate = playbackRate;
    video.preservesPitch = true;
    video.mozPreservesPitch = true;
    video.webkitPreservesPitch = true;

    const targetTime = Math.min(
      Math.max(0, pendingSeekRef.current),
      dur > 1 ? dur - 0.5 : 0
    );
    if (targetTime > 0) {
      video.currentTime = targetTime;
      setCurrentTime(targetTime);
    }

    if (shouldAutoPlayRef.current) {
      shouldAutoPlayRef.current = false;
      const playPromise = video.play();
      if (playPromise) {
        playPromise.catch(() => {
          // Browser blocked unmuted autoplay; user can click Play directly
          setIsPlaying(false);
        });
      }
    }
  };

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;

    const nowTime = video.currentTime;
    const dur = Number.isFinite(video.duration) ? video.duration : 0;

    // A-B Verse Loop enforcement
    if (loop.active && loop.a !== null && loop.b !== null && loop.b > loop.a) {
      if (nowTime >= loop.b) {
        video.currentTime = loop.a;
        setCurrentTime(loop.a);
        return;
      }
    }

    if (!isSeeking) {
      setCurrentTime(nowTime);
    }

    // End-of-video completion check (>= 98%)
    if (dur > 0 && nowTime / dur >= COMPLETION_THRESHOLD && !completionFiredRef.current) {
      completionFiredRef.current = true;
      onReachCompletion(trackRef.current, dur);
    }

    // Throttled background auto-save every 5 seconds during playback
    const now = Date.now();
    if (!video.paused && now - lastAutosaveAtRef.current >= AUTOSAVE_INTERVAL_MS) {
      if (!completionFiredRef.current) {
        persistNow('timeupdate');
      }
    }
  };

  const handlePause = () => {
    setIsPlaying(false);
    if (!completionFiredRef.current) {
      persistNow('pause');
    }
  };

  const handlePlay = () => {
    const video = videoRef.current;
    if (video) {
      video.defaultPlaybackRate = playbackRate;
      video.playbackRate = playbackRate;
      video.preservesPitch = true;
      video.mozPreservesPitch = true;
      video.webkitPreservesPitch = true;
    }
    setIsPlaying(true);
  };

  const handleEnded = () => {
    setIsPlaying(false);
    const video = videoRef.current;
    const dur = video && Number.isFinite(video.duration) ? video.duration : duration;
    completionFiredRef.current = true;
    onTrackEnded(trackRef.current, dur);
  };

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) {
      void video.play().catch(() => {
        setIsPlaying(false);
      });
    } else {
      video.pause();
    }
  }, []);

  const seekTo = useCallback(
    (targetSeconds: number, toastText?: string) => {
      const video = videoRef.current;
      if (!video) return;
      const maxTime = Number.isFinite(video.duration) ? video.duration : duration;
      const clamped = Math.max(0, Math.min(maxTime || targetSeconds, targetSeconds));
      video.currentTime = clamped;
      setCurrentTime(clamped);
      if (toastText) showToast(toastText);
    },
    [duration, showToast]
  );

  const seekRelative = useCallback(
    (delta: number) => {
      const video = videoRef.current;
      if (!video) return;
      const label = delta > 0 ? `+${delta}s` : `${delta}s`;
      seekTo(video.currentTime + delta, label);
    },
    [seekTo]
  );

  const quickRewind = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    seekTo(video.currentTime - 10, 'Rewind 10s');
  }, [seekTo]);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    showToast(nextMuted ? 'Muted' : 'Unmuted');
  }, [showToast]);

  const handleVolumeChange = (nextVolume: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = nextVolume;
    setVolume(nextVolume);
    if (nextVolume === 0) {
      video.muted = true;
      setIsMuted(true);
    } else if (video.muted) {
      video.muted = false;
      setIsMuted(false);
    }
  };

  const toggleFullscreen = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    if (!document.fullscreenElement) {
      void container.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  }, []);

  const handleSpeedSelect = (rate: PlaybackSpeed) => {
    onPlaybackRateChange(rate);
    showToast(`Speed ${rate}x`);
  };

  // A-B Verse Loop Controls
  const markLoopA = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const pointA = video.currentTime;
    setLoop((prev) => {
      if (prev.b !== null && prev.b > pointA + 0.5) {
        return { a: pointA, b: prev.b, active: true };
      }
      return { a: pointA, b: null, active: false };
    });
    showToast(`Loop A set at ${formatTime(pointA)}`);
  }, [showToast]);

  const markLoopB = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const pointB = video.currentTime;
    setLoop((prev) => {
      const pointA = prev.a !== null && prev.a < pointB - 0.5 ? prev.a : Math.max(0, pointB - 10);
      video.currentTime = pointA;
      setCurrentTime(pointA);
      showToast(`Looping ${formatTime(pointA)} – ${formatTime(pointB)}`);
      return { a: pointA, b: pointB, active: true };
    });
  }, [showToast]);

  const clearLoop = useCallback(() => {
    setLoop((prev) => {
      if (prev.a === null && prev.b === null && !prev.active) return prev;
      showToast('A-B Loop cleared');
      return { a: null, b: null, active: false };
    });
  }, [showToast]);

  const shortcutHandlers = useMemo(
    () => ({
      enabled: Boolean(videoUrl),
      onTogglePlay: togglePlay,
      onSeekRelative: seekRelative,
      onQuickRewind: quickRewind,
      onToggleMute: toggleMute,
      onToggleFullscreen: toggleFullscreen,
      onMarkLoopA: markLoopA,
      onMarkLoopB: markLoopB,
      onClearLoop: clearLoop,
      onToggleShortcutsModal,
    }),
    [
      videoUrl,
      togglePlay,
      seekRelative,
      quickRewind,
      toggleMute,
      toggleFullscreen,
      markLoopA,
      markLoopB,
      clearLoop,
      onToggleShortcutsModal,
    ]
  );

  useKeyboardShortcuts(shortcutHandlers);

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const loopStartPercent =
    duration > 0 && loop.a !== null ? Math.min(100, (loop.a / duration) * 100) : null;
  const loopEndPercent =
    duration > 0 && loop.b !== null ? Math.min(100, (loop.b / duration) * 100) : null;

  return (
    <section className="player-shell" ref={containerRef} aria-label="Read-Along Video Player">
      {/* Top Player Bar */}
      <div className="player-topbar">
        <div className="player-topbar-left">
          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={() => {
              persistNow('back-home');
              onBackHome();
            }}
            title="Return to Dashboard"
          >
            <ChevronLeft size={16} />
            <span>Home</span>
          </button>

          <div className="player-title-group">
            <div className="player-surah-meta">
              {track.numberLabel && <span className="surah-badge">Surah {track.numberLabel}</span>}
              <span className="track-counter">
                {trackIndex + 1} of {totalTracks}
              </span>
              {isCompleted && (
                <span className="completed-pill">
                  <CheckCircle2 size={13} /> Completed
                </span>
              )}
            </div>
            <h2 className="player-surah-title">{track.displayName}</h2>
          </div>
        </div>

        <div className="player-topbar-right">
          {wakeLock.active && (
            <span
              className="status-pill status-pill-awake"
              title="Screen Wake Lock is active so your display won't dim while reading"
            >
              <Sun size={13} />
              <span>Screen Awake</span>
            </span>
          )}
          {lastSavedLabel && (
            <span className="status-pill status-pill-muted" aria-live="polite">
              {lastSavedLabel}
            </span>
          )}
          <button
            type="button"
            className="btn-icon"
            onClick={onToggleShortcutsModal}
            title="Keyboard Shortcuts (?)"
            aria-label="Keyboard Shortcuts"
          >
            <Keyboard size={17} />
          </button>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={onTogglePlaylist}
            title="Open Surah Playlist"
          >
            <ListVideo size={16} />
            <span>Surahs</span>
          </button>
        </div>
      </div>

      {/* Video Stage */}
      <div className="video-stage">
        {loadError ? (
          <div className="video-error-state">
            <p className="video-error-title">Unable to open video file</p>
            <p className="video-error-text">{loadError}</p>
            <button type="button" className="btn-primary" onClick={onBackHome}>
              Return to Library
            </button>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              src={videoUrl ?? undefined}
              className="video-element"
              playsInline
              preload="metadata"
              onClick={togglePlay}
              onDoubleClick={toggleFullscreen}
              onLoadedMetadata={handleLoadedMetadata}
              onTimeUpdate={handleTimeUpdate}
              onPlay={handlePlay}
              onPause={handlePause}
              onEnded={handleEnded}
            />

            {isLoadingMedia && (
              <div className="video-overlay-center">
                <div className="spinner" aria-label="Loading local video" />
              </div>
            )}

            {!isLoadingMedia && !isPlaying && (
              <button
                type="button"
                className="video-big-play"
                onClick={togglePlay}
                aria-label="Play video"
              >
                <Play size={34} fill="currentColor" />
              </button>
            )}

            {statusToast && (
              <div className="video-toast" role="status" aria-live="polite">
                {statusToast}
              </div>
            )}
          </>
        )}
      </div>

      {/* Scrubber Timeline with A-B Loop Highlight */}
      <div className="player-controls-panel">
        <div className="timeline-row">
          <span className="time-label">{formatTime(currentTime)}</span>

          <div className="scrubber-wrap">
            <div className="scrubber-track">
              <div
                className="scrubber-fill"
                style={{ width: `${progressPercent}%` }}
              />
              {loopStartPercent !== null && loopEndPercent !== null && (
                <div
                  className="scrubber-ab-band"
                  style={{
                    left: `${loopStartPercent}%`,
                    width: `${Math.max(0.5, loopEndPercent - loopStartPercent)}%`,
                  }}
                />
              )}
              {loopStartPercent !== null && (
                <span
                  className="scrubber-pin scrubber-pin-a"
                  style={{ left: `${loopStartPercent}%` }}
                  title={`Loop A: ${formatTime(loop.a ?? 0)}`}
                >
                  A
                </span>
              )}
              {loopEndPercent !== null && (
                <span
                  className="scrubber-pin scrubber-pin-b"
                  style={{ left: `${loopEndPercent}%` }}
                  title={`Loop B: ${formatTime(loop.b ?? 0)}`}
                >
                  B
                </span>
              )}
            </div>

            <input
              type="range"
              className="scrubber-input"
              aria-label="Seek video position"
              min={0}
              max={duration || 100}
              step={0.1}
              value={Math.min(currentTime, duration || 100)}
              onMouseDown={() => setIsSeeking(true)}
              onTouchStart={() => setIsSeeking(true)}
              onChange={(e) => {
                const val = Number(e.target.value);
                setCurrentTime(val);
                if (videoRef.current) {
                  videoRef.current.currentTime = val;
                }
              }}
              onMouseUp={() => {
                setIsSeeking(false);
                persistNow('seek');
              }}
              onTouchEnd={() => {
                setIsSeeking(false);
                persistNow('seek');
              }}
            />
          </div>

          <span className="time-label time-label-right">
            {formatTime(duration)}
          </span>
        </div>

        {/* Main Controls Bar */}
        <div className="controls-bar">
          {/* Transport & Quick Rewind */}
          <div className="controls-group">
            <button
              type="button"
              className="btn-icon"
              onClick={onSelectPrev}
              disabled={!hasPrev}
              title="Previous Surah"
              aria-label="Previous Surah"
            >
              <ChevronLeft size={19} />
            </button>

            <button
              type="button"
              className="btn-play-toggle"
              onClick={togglePlay}
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
            </button>

            <button
              type="button"
              className="btn-icon"
              onClick={onSelectNext}
              disabled={!hasNext}
              title="Next Surah"
              aria-label="Next Surah"
            >
              <ChevronRight size={19} />
            </button>

            <button
              type="button"
              className="btn-rewind"
              onClick={quickRewind}
              title="Quick Rewind 10 seconds (R)"
            >
              <RotateCcw size={15} />
              <span>-10s</span>
            </button>

            {duration > 0 && (
              <span className="remaining-hint">{formatRemaining(currentTime, duration)}</span>
            )}
          </div>

          {/* Read-Along Study Controls: Speed + A-B Verse Loop */}
          <div className="controls-group controls-study">
            {/* Speed Presets */}
            <div className="segmented-control" role="group" aria-label="Playback speed">
              <span className="control-prefix-icon" title="Pitch-preserved speed">
                <Gauge size={14} />
              </span>
              {ALLOWED_SPEEDS.map((speed) => (
                <button
                  key={speed}
                  type="button"
                  className={`seg-btn ${playbackRate === speed ? 'seg-btn-active' : ''}`}
                  onClick={() => handleSpeedSelect(speed)}
                  aria-pressed={playbackRate === speed}
                >
                  {speed}x
                </button>
              ))}
            </div>

            {/* A-B Verse Loop */}
            <div
              className={`ab-loop-group ${loop.active ? 'ab-loop-active' : ''}`}
              role="group"
              aria-label="A-B Verse Loop"
            >
              <span className="control-prefix-icon" title="A-B Verse Loop">
                <Repeat size={14} />
              </span>
              <button
                type="button"
                className={`ab-btn ${loop.a !== null ? 'ab-btn-set' : ''}`}
                onClick={markLoopA}
                title="Set Loop Start Point A (A or [)"
              >
                {loop.a !== null ? `A ${formatTime(loop.a)}` : 'Set A'}
              </button>
              <button
                type="button"
                className={`ab-btn ${loop.b !== null ? 'ab-btn-set' : ''}`}
                onClick={markLoopB}
                title="Set Loop End Point B and start looping (B or ])"
              >
                {loop.b !== null ? `B ${formatTime(loop.b)}` : 'Set B'}
              </button>
              {(loop.a !== null || loop.b !== null) && (
                <button
                  type="button"
                  className="ab-clear-btn"
                  onClick={clearLoop}
                  title="Clear A-B Loop (Esc)"
                  aria-label="Clear A-B Loop"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Volume & Fullscreen */}
          <div className="controls-group controls-right">
            <button
              type="button"
              className="btn-icon"
              onClick={toggleMute}
              title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <input
              type="range"
              className="volume-slider"
              aria-label="Volume"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : volume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
            />

            <button
              type="button"
              className="btn-icon"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
