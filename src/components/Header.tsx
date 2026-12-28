import React from 'react';
import {
  BookOpen,
  Download,
  FolderOpen,
  Keyboard,
  ListVideo,
  WifiOff,
} from 'lucide-react';

interface HeaderProps {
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
            <span className="brand-subtitle">Local Offline Video Player</span>
          </span>
        </button>

        <div className="header-actions">
          <span className="offline-badge" title="Plays local files directly from your drive with zero internet required">
            <WifiOff size={13} />
            <span>100% Offline</span>
          </span>

          {folderName && (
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

          {trackCount > 0 && (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={onTogglePlaylist}
            >
              <ListVideo size={15} />
              <span>Playlist</span>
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
