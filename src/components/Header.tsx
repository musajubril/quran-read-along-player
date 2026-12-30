import React from 'react';
import {
  BookOpen,
  Clapperboard,
  Cloud,
  Download,
  Film,
  FolderOpen,
  Keyboard,
  LayoutDashboard,
  ListVideo,
  LogIn,
  LogOut,
  Moon,
  Sparkles,
  Sun,
  WifiOff,
} from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';
import type { AppMode } from '../types/quran';
import { formatHasanatCompact } from '../utils/hasanat';

interface HeaderProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  userEmail: string | null;
  isSyncingCloud: boolean;
  onOpenAuth: () => void;
  onSignOut: () => void;
  todayHasanat: number;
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
  theme,
  onToggleTheme,
  userEmail,
  isSyncingCloud,
  onOpenAuth,
  onSignOut,
  todayHasanat,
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
              {mode === 'dashboard'
                ? 'Hasanat · Streaks · Night Sunnah'
                : mode === 'quran'
                  ? 'Synced Text & Reciter Audio'
                  : mode === 'reels'
                    ? '9:16 Social Media Clip Studio'
                    : 'Local Offline Video Player'}
            </span>
          </span>
        </button>

        {/* Primary Mode Switcher */}
        <nav className="mode-switcher" aria-label="Player Mode">
          <button
            type="button"
            className={`mode-tab ${mode === 'dashboard' ? 'mode-tab-active' : ''}`}
            onClick={() => onModeChange('dashboard')}
            aria-pressed={mode === 'dashboard'}
          >
            <LayoutDashboard size={15} />
            <span>Dashboard</span>
          </button>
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
            className={`mode-tab ${mode === 'reels' ? 'mode-tab-active' : ''}`}
            onClick={() => onModeChange('reels')}
            aria-pressed={mode === 'reels'}
          >
            <Clapperboard size={15} />
            <span>Reel Studio</span>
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
          <button
            type="button"
            className="header-hasanat-chip"
            onClick={() => onModeChange('dashboard')}
            title="Today's Hasanat (10 per Arabic letter recited)"
          >
            <Sparkles size={13} />
            <span>
              {formatHasanatCompact(todayHasanat)}
              <span className="hasanat-today-word"> today</span>
            </span>
          </button>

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
              className="btn-secondary btn-sm header-playlist-btn"
              onClick={onTogglePlaylist}
            >
              <ListVideo size={15} />
              <span>{mode === 'quran' ? 'Surahs' : 'Playlist'}</span>
            </button>
          )}

          <button
            type="button"
            className="btn-icon theme-toggle-btn"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          <button
            type="button"
            className="btn-icon header-shortcuts-btn"
            onClick={onToggleShortcuts}
            title="Keyboard Shortcuts (?)"
            aria-label="Keyboard Shortcuts"
          >
            <Keyboard size={17} />
          </button>

          {userEmail ? (
            <button
              type="button"
              className="btn-secondary btn-sm account-chip"
              onClick={onSignOut}
              title={`Signed in as ${userEmail} — Click to sign out`}
            >
              <Cloud size={14} className={isSyncingCloud ? 'animate-pulse' : ''} />
              <span className="account-chip-email">{userEmail.split('@')[0]}</span>
              <LogOut size={13} />
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary btn-sm header-signin-btn"
              onClick={onOpenAuth}
              title="Sign in to sync Hasanat, streaks & bedtime reminders across devices"
            >
              <LogIn size={14} />
              <span>Sign In</span>
            </button>
          )}

          {canInstallPwa && (
            <button
              type="button"
              className="btn-primary btn-sm header-install-btn"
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
