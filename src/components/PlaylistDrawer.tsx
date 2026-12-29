import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  FolderOpen,
  Play,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import type { FileProgressMap, VideoTrack } from '../types';
import { formatTime, getProgressPercent } from '../utils/format';

interface PlaylistDrawerProps {
  open: boolean;
  tracks: VideoTrack[];
  activeFileName: string | null;
  bookmarkedFileName: string | null;
  completedFiles: string[];
  fileProgressMap: FileProgressMap;
  folderName: string | null;
  onClose: () => void;
  onSelectTrack: (track: VideoTrack) => void;
  onToggleCompleted: (fileName: string) => void;
  onRefreshLibrary: () => void;
  onChangeFolder: () => void;
}

export const PlaylistDrawer: React.FC<PlaylistDrawerProps> = ({
  open,
  tracks,
  activeFileName,
  bookmarkedFileName,
  completedFiles,
  fileProgressMap,
  folderName,
  onClose,
  onSelectTrack,
  onToggleCompleted,
  onRefreshLibrary,
  onChangeFolder,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'remaining' | 'completed'>('all');

  const completedSet = useMemo(() => new Set(completedFiles), [completedFiles]);

  const filteredTracks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tracks.filter((t) => {
      const isDone = completedSet.has(t.fileName);
      if (filter === 'completed' && !isDone) return false;
      if (filter === 'remaining' && isDone) return false;
      if (!q) return true;
      return (
        t.displayName.toLowerCase().includes(q) ||
        t.fileName.toLowerCase().includes(q) ||
        (t.numberLabel && t.numberLabel.includes(q))
      );
    });
  }, [tracks, query, filter, completedSet]);

  const completedCount = tracks.filter((t) => completedSet.has(t.fileName)).length;
  const overallPercent = tracks.length > 0 ? Math.round((completedCount / tracks.length) * 100) : 0;

  if (!open) return null;

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Surah Playlist Drawer"
      onClick={onClose}
    >
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div>
            <h2 className="drawer-title">Surah Playlist</h2>
            <p className="drawer-subtitle">
              {folderName ?? 'Local Library'} · {completedCount} of {tracks.length} completed (
              {overallPercent}%)
            </p>
          </div>
          <div className="drawer-header-actions">
            <button
              type="button"
              className="btn-icon"
              onClick={onRefreshLibrary}
              title="Rescan folder for new videos"
              aria-label="Rescan folder"
            >
              <RefreshCw size={16} />
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={onClose}
              aria-label="Close playlist drawer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Overall completion bar */}
        <div className="drawer-overall-progress">
          <div className="progress-track">
            <div
              className="progress-fill progress-fill-teal"
              style={{ width: `${overallPercent}%` }}
            />
          </div>
        </div>

        {/* Search & Filter */}
        <div className="drawer-tools">
          <div className="search-input-wrap">
            <Search size={15} className="search-icon" />
            <Input
              type="search"
              className="pl-9"
              placeholder="Search Surah by name or number..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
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
                {tab === 'all'
                  ? `All (${tracks.length})`
                  : tab === 'remaining'
                    ? `Remaining (${tracks.length - completedCount})`
                    : `Done (${completedCount})`}
              </button>
            ))}
          </div>
        </div>

        {/* Track List */}
        <div className="drawer-list">
          {filteredTracks.length === 0 ? (
            <div className="drawer-empty">No Surahs match your filter.</div>
          ) : (
            filteredTracks.map((track) => {
              const isActive = activeFileName === track.fileName;
              const isBookmarked = bookmarkedFileName === track.fileName;
              const isDone = completedSet.has(track.fileName);
              const fp = fileProgressMap[track.fileName];
              const pct = isDone
                ? 100
                : fp
                  ? getProgressPercent(fp.timestamp, fp.duration)
                  : 0;

              return (
                <div
                  key={track.fileName}
                  className={`drawer-item ${isActive ? 'drawer-item-active' : ''}`}
                >
                  <button
                    type="button"
                    className="drawer-item-check"
                    onClick={() => onToggleCompleted(track.fileName)}
                    title={isDone ? 'Mark as unread' : 'Mark as completed'}
                    aria-label={
                      isDone
                        ? `Mark ${track.displayName} as unread`
                        : `Mark ${track.displayName} as completed`
                    }
                  >
                    {isDone ? (
                      <CheckCircle2 size={18} className="icon-done" />
                    ) : (
                      <Circle size={18} className="icon-undone" />
                    )}
                  </button>

                  <button
                    type="button"
                    className="drawer-item-main"
                    onClick={() => {
                      onSelectTrack(track);
                      onClose();
                    }}
                  >
                    <div className="drawer-item-top">
                      <span className="drawer-item-title">
                        {track.numberLabel && (
                          <span className="drawer-item-num">{track.numberLabel}</span>
                        )}
                        <span>{track.displayName}</span>
                      </span>
                      {isActive ? (
                        <span className="pill-playing">
                          <Play size={10} fill="currentColor" /> Playing
                        </span>
                      ) : isBookmarked ? (
                        <span className="pill-bookmark">Bookmarked</span>
                      ) : null}
                    </div>

                    <div className="drawer-item-sub">
                      {isDone ? (
                        <span>Completed</span>
                      ) : fp && fp.timestamp > 0 ? (
                        <span>
                          Paused at {formatTime(fp.timestamp)}
                          {fp.duration > 0 ? ` · ${Math.round(pct)}%` : ''}
                        </span>
                      ) : (
                        <span>Starts at 00:00</span>
                      )}
                    </div>

                    {pct > 0 && (
                      <div className="progress-track progress-track-xs">
                        <div
                          className={`progress-fill ${
                            isDone ? 'progress-fill-emerald' : 'progress-fill-gold'
                          }`}
                          style={{ width: `${Math.max(pct, 3)}%` }}
                        />
                      </div>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="drawer-footer">
          <button type="button" className="btn-secondary btn-sm btn-full" onClick={onChangeFolder}>
            <FolderOpen size={15} />
            <span>Change Local Folder</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
