import React from 'react';
import {
  BookOpen,
  Clapperboard,
  Cloud,
  Download,
  Keyboard,
  LayoutDashboard,
  ListVideo,
  LogIn,
  LogOut,
  Moon,
  Sparkles,
  Sun,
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
  canInstallPwa: boolean;
  onInstallPwa: () => void;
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
  canInstallPwa,
  onInstallPwa,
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
                ? 'Hasanat · Streaks · Sunnah Routines'
                : mode === 'quran'
                  ? 'Synced Text, Tafsir & 48 Reciters'
                  : '9:16 Social Media Clip Studio'}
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

          {mode === 'quran' && (
            <button
              type="button"
              className="btn-secondary btn-sm header-playlist-btn"
              onClick={onTogglePlaylist}
            >
              <ListVideo size={15} />
              <span>Surahs</span>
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
