import React from 'react';
import {
  BookOpen,
  Download,
  Film,
  FolderOpen,
  Keyboard,
  ListVideo,
  WifiOff,
} from 'lucide-react';
import type { AppMode } from '../types/quran';

interface HeaderProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  folderName: string | null;
  trackCount: number;
  completedCount: number;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onChangeFolder: () => void;
  onTogglePlaylist: () => void;
  onToggleShortcuts: () => void;
  onGoHome: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  mode,
  onModeChange,
  folderName,
  trackCount,
  completedCount,
  canInstallPwa,
  onInstallPwa,
  onChangeFolder,
  onTogglePlaylist,
  onToggleShortcuts,
  onGoHome,
}) => {
  return (
    <header className="app-header">
      <div className="app-header-inner">
        <button type="button" className="brand-button" onClick={onGoHome}>
          <span className="brand-icon" aria-hidden="true">
            <BookOpen size={20} />
          </span>
          <span className="brand-text">
            <span className="brand-title">Quran Read-Along</span>
            <span className="brand-subtitle">
              {mode === 'quran'
                ? 'Synced Text & Reciter Audio'
                : 'Local Offline Video Player'}
            </span>
          </span>
        </button>

        {/* Primary Mode Switcher */}
        <nav className="mode-switcher" aria-label="Player Mode">
          <button
            type="button"
            className={`mode-tab ${mode === 'quran' ? 'mode-tab-active' : ''}`}
            onClick={() => onModeChange('quran')}
            aria-pressed={mode === 'quran'}
          >
            <BookOpen size={15} />
            <span>Quran & Reciters</span>
          </button>
          <button
            type="button"
            className={`mode-tab ${mode === 'local' ? 'mode-tab-active' : ''}`}
            onClick={() => onModeChange('local')}
            aria-pressed={mode === 'local'}
          >
            <Film size={15} />
            <span>Local Videos</span>
          </button>
        </nav>

        <div className="header-actions">
          {mode === 'local' && (
            <span
              className="offline-badge"
              title="Plays local video files directly from your drive with zero internet required"
            >
              <WifiOff size={13} />
              <span>100% Offline</span>
            </span>
          )}

          {mode === 'local' && folderName && (
            <button
              type="button"
              className="btn-ghost btn-sm folder-chip"
              onClick={onChangeFolder}
              title="Switch local Quran video folder"
            >
              <FolderOpen size={15} />
              <span className="folder-chip-name">{folderName}</span>
              {trackCount > 0 && (
                <span className="folder-chip-count">
                  {completedCount}/{trackCount}
                </span>
              )}
            </button>
          )}

          {((mode === 'local' && trackCount > 0) || mode === 'quran') && (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={onTogglePlaylist}
            >
              <ListVideo size={15} />
              <span>{mode === 'quran' ? 'Surahs' : 'Playlist'}</span>
            </button>
          )}

          <button
            type="button"
            className="btn-icon"
            onClick={onToggleShortcuts}
            title="Keyboard Shortcuts (?)"
            aria-label="Keyboard Shortcuts"
          >
            <Keyboard size={17} />
          </button>

          {canInstallPwa && (
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={onInstallPwa}
              title="Install as an offline desktop or mobile app"
            >
              <Download size={14} />
              <span>Install App</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
