import React, { useRef } from 'react';
import {
  AlertCircle,
  FolderKey,
  FolderOpen,
  HardDrive,
  Repeat,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { LibraryStatus } from '../types';

interface FolderConnectCardProps {
  status: LibraryStatus;
  folderName: string | null;
  errorMessage: string | null;
  supportsPicker: boolean;
  hasBookmark: boolean;
  onPickFolder: () => void;
  onGrantPermission: () => void;
  onFallbackFilesSelected: (files: FileList) => void;
}

export const FolderConnectCard: React.FC<FolderConnectCardProps> = ({
  status,
  folderName,
  errorMessage,
  supportsPicker,
  hasBookmark,
  onPickFolder,
  onGrantPermission,
  onFallbackFilesSelected,
}) => {
  const fallbackInputRef = useRef<HTMLInputElement | null>(null);

  const handleFallbackClick = () => {
    fallbackInputRef.current?.click();
  };

  const handleFallbackChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFallbackFilesSelected(e.target.files);
      e.target.value = '';
    }
  };

  return (
    <section className="connect-card" aria-label="Connect Local Quran Video Folder">
      <div className="connect-card-body">
        <div className="connect-icon-badge" aria-hidden="true">
          {status === 'needs-permission' ? <FolderKey size={26} /> : <FolderOpen size={26} />}
        </div>

        {status === 'needs-permission' && folderName ? (
          <>
            <h2 className="connect-title">Reconnect "{folderName}"</h2>
            <p className="connect-subtitle">
              Your browser asks for a quick read permission after a restart to keep your local
              files private. Grant access to browse your full Surah playlist
              {hasBookmark ? ' or tap Continue Reading above.' : '.'}
            </p>
            <div className="connect-actions">
              <button type="button" className="btn-primary btn-lg" onClick={onGrantPermission}>
                <FolderKey size={18} />
                <span>Grant Folder Access</span>
              </button>
              <button type="button" className="btn-secondary btn-lg" onClick={onPickFolder}>
                <FolderOpen size={18} />
                <span>Choose Different Folder</span>
              </button>
            </div>
          </>
        ) : status === 'empty' ? (
          <>
            <h2 className="connect-title">No video files found in "{folderName}"</h2>
            <p className="connect-subtitle">
              Place numbered <code>.mp4</code> Quran read-along videos (for example{' '}
              <code>001_Al-Fatihah.mp4</code>, <code>002_Al-Baqarah.mp4</code>) inside your
              folder, then select it again.
            </p>
            <div className="connect-actions">
              <button
                type="button"
                className="btn-primary btn-lg"
                onClick={supportsPicker ? onPickFolder : handleFallbackClick}
              >
                <FolderOpen size={18} />
                <span>Select Video Folder</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 className="connect-title">Select Your Local Quran Video Folder</h2>
            <p className="connect-subtitle">
              Play audio-visual Quran videos directly from your drive with zero cloud uploads.
              Your exact reading timestamp, playback speed, and completed Surahs stay saved
              automatically on this device.
            </p>

            <div className="connect-actions">
              {supportsPicker ? (
                <button type="button" className="btn-primary btn-lg" onClick={onPickFolder}>
                  <FolderOpen size={18} />
                  <span>Open Quran Videos Folder</span>
                </button>
              ) : (
                <button type="button" className="btn-primary btn-lg" onClick={handleFallbackClick}>
                  <FolderOpen size={18} />
                  <span>Choose Videos Folder</span>
                </button>
              )}

              {supportsPicker && (
                <button
                  type="button"
                  className="btn-ghost btn-sm"
                  onClick={handleFallbackClick}
                >
                  Use standard file picker instead
                </button>
              )}
            </div>
          </>
        )}

        <input
          ref={fallbackInputRef}
          type="file"
          className="sr-only"
          multiple
          accept="video/*"
          webkitdirectory=""
          onChange={handleFallbackChange}
        />

        {errorMessage && (
          <div className="inline-alert" role="alert">
            <AlertCircle size={16} />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Helpful Naming & Feature Hints */}
        <div className="connect-hints-grid">
          <div className="hint-tile">
            <HardDrive size={16} className="hint-icon" />
            <div>
              <div className="hint-title">Recommended Naming</div>
              <div className="hint-desc">
                <code>001_Al-Fatihah.mp4</code>, <code>002_Al-Baqarah.mp4</code> — naturally
                sorted automatically.
              </div>
            </div>
          </div>

          <div className="hint-tile">
            <Repeat size={16} className="hint-icon" />
            <div>
              <div className="hint-title">Read-Along Study Tools</div>
              <div className="hint-desc">
                0.75x–1.25x pitch-preserved speed, -10s quick rewind, A-B verse loop, and wake
                lock.
              </div>
            </div>
          </div>

          <div className="hint-tile">
            <ShieldCheck size={16} className="hint-icon" />
            <div>
              <div className="hint-title">Private & Offline</div>
              <div className="hint-desc">
                Videos never leave your computer. Read-only folder access stays local in your
                browser.
              </div>
            </div>
          </div>
        </div>

        {!supportsPicker && (
          <p className="browser-compat-note">
            <Sparkles size={13} />
            <span>
              Tip: Use Chrome or Edge for persistent one-click folder reconnection across sessions.
            </span>
          </p>
        )}
      </div>
    </section>
  );
};
