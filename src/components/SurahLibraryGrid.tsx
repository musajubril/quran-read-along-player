import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Play,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import type { FileProgressMap, VideoTrack } from '../types';
import { formatTime, getProgressPercent } from '../utils/format';

interface SurahLibraryGridProps {
  tracks: VideoTrack[];
  folderName: string | null;
  bookmarkedFileName: string | null;
  completedFiles: string[];
  fileProgressMap: FileProgressMap;
  onSelectTrack: (track: VideoTrack) => void;
  onToggleCompleted: (fileName: string) => void;
  onRefreshLibrary: () => void;
  onResetProgress: () => void;
}

export const SurahLibraryGrid: React.FC<SurahLibraryGridProps> = ({
  tracks,
  folderName,
  bookmarkedFileName,
  completedFiles,
  fileProgressMap,
  onSelectTrack,
  onToggleCompleted,
  onRefreshLibrary,
  onResetProgress,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'remaining' | 'completed'>('all');

  const completedSet = useMemo(() => new Set(completedFiles), [completedFiles]);
  const completedCount = useMemo(
    () => tracks.filter((t) => completedSet.has(t.fileName)).length,
    [tracks, completedSet]
  );

  const visibleTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tracks.filter((track) => {
      const isDone = completedSet.has(track.fileName);
      if (filter === 'completed' && !isDone) return false;
      if (filter === 'remaining' && isDone) return false;
      if (!q) return true;
      return (
        track.displayName.toLowerCase().includes(q) ||
        track.fileName.toLowerCase().includes(q) ||
        (track.numberLabel && track.numberLabel.includes(q))
      );
    });
  }, [tracks, searchQuery, filter, completedSet]);

  const overallPercent = tracks.length > 0 ? Math.round((completedCount / tracks.length) * 100) : 0;

  return (
    <section className="library-section" aria-label="Surah Playlist">
      <div className="library-header">
        <div>
          <h2 className="section-heading">Surah Playlist</h2>
          <p className="section-subheading">
            {folderName ?? 'Local Folder'} · {tracks.length}{' '}
            {tracks.length === 1 ? 'video' : 'videos'} · {completedCount} completed (
            {overallPercent}%)
          </p>
        </div>

        <div className="library-header-controls">
          <div className="search-input-wrap search-input-sm">
            <Search size={15} className="search-icon" />
            <Input
              type="search"
              className="pl-9"
              placeholder="Find a Surah..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="filter-tabs" role="tablist">
            {(['all', 'remaining', 'completed'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={filter === tab}
                className={`filter-tab ${filter === tab ? 'filter-tab-active' : ''}`}
                onClick={() => setFilter(tab)}
              >
                {tab === 'all' ? 'All' : tab === 'remaining' ? 'In Progress' : 'Completed'}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn-icon"
            onClick={onRefreshLibrary}
            title="Rescan local folder"
            aria-label="Rescan local folder"
          >
            <RefreshCw size={16} />
          </button>

          {(completedCount > 0 || bookmarkedFileName) && (
            <button
              type="button"
              className="btn-icon"
              onClick={onResetProgress}
              title="Reset saved reading progress"
              aria-label="Reset saved reading progress"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Overall library completion bar */}
      <div className="library-progress-bar">
        <div className="progress-track">
          <div
            className="progress-fill progress-fill-teal"
            style={{ width: `${overallPercent}%` }}
          />
        </div>
      </div>

      {visibleTracks.length === 0 ? (
        <div className="empty-filter-state">
          No Surahs match "{searchQuery || filter}".
        </div>
      ) : (
        <div className="surah-grid">
          {visibleTracks.map((track) => {
            const isDone = completedSet.has(track.fileName);
            const isBookmarked = bookmarkedFileName === track.fileName;
            const fp = fileProgressMap[track.fileName];
            const percent = isDone
              ? 100
              : fp
                ? getProgressPercent(fp.timestamp, fp.duration)
                : 0;

            return (
              <article
                key={track.fileName}
                className={`surah-card ${isBookmarked ? 'surah-card-bookmarked' : ''} ${
                  isDone ? 'surah-card-completed' : ''
                }`}
              >
                <div className="surah-card-top">
                  <button
                    type="button"
                    className="surah-card-trigger"
                    onClick={() => onSelectTrack(track)}
                  >
                    <span className="surah-index-badge">
                      {track.numberLabel ?? '•'}
                    </span>

                    <div className="surah-card-meta">
                      <div className="surah-card-title-row">
                        <h3 className="surah-card-title">{track.displayName}</h3>
                        {isBookmarked && (
                          <span className="pill-bookmark">Last Read</span>
                        )}
                      </div>
                      <p className="surah-card-sub">
                        {isDone ? (
                          'Completed'
                        ) : fp && fp.timestamp > 0 ? (
                          <>
                            Resume at {formatTime(fp.timestamp)}
                            {fp.duration > 0 ? ` / ${formatTime(fp.duration)}` : ''}
                          </>
                        ) : (
                          'Start from 00:00'
                        )}
                      </p>
                    </div>

                    <span className="surah-play-icon" aria-hidden="true">
                      <Play size={15} fill="currentColor" />
                    </span>
                  </button>

                  <button
                    type="button"
                    className="surah-check-btn"
                    onClick={() => onToggleCompleted(track.fileName)}
                    title={isDone ? 'Mark as unread' : 'Mark as completed'}
                    aria-label={
                      isDone
                        ? `Mark ${track.displayName} as unread`
                        : `Mark ${track.displayName} as completed`
                    }
                  >
                    {isDone ? (
                      <CheckCircle2 size={19} className="icon-done" />
                    ) : (
                      <Circle size={19} className="icon-undone" />
                    )}
                  </button>
                </div>

                <div className="progress-track progress-track-xs">
                  <div
                    className={`progress-fill ${
                      isDone ? 'progress-fill-emerald' : 'progress-fill-gold'
                    }`}
                    style={{ width: `${percent > 0 ? Math.max(percent, 3) : 0}%` }}
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
