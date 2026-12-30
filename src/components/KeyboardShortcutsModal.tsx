import React, { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const QURAN_SHORTCUTS = [
  { keys: ['Space'], action: 'Play / Pause recitation' },
  { keys: ['←', '→'], action: 'Previous / Next Ayah' },
  { keys: ['R'], action: 'Replay current Ayah from start' },
  { keys: ['A', 'B'], action: 'Mark A-B Ayah loop start / end' },
  { keys: ['Esc'], action: 'Clear active A-B Ayah loop' },
  { keys: ['M'], action: 'Mute / Unmute audio' },
  { keys: ['?'], action: 'Show or hide this shortcuts guide' },
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  open,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Keyboard size={18} />
            <h3 id="shortcuts-modal-title">Keyboard Shortcuts</h3>
          </div>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Close shortcuts dialog"
          >
            <X size={18} />
          </button>
        </div>

        <ul className="shortcuts-list">
          {QURAN_SHORTCUTS.map((item) => (
            <li key={item.action} className="shortcut-row">
              <span className="shortcut-action">{item.action}</span>
              <span className="shortcut-keys">
                {item.keys.map((k) => (
                  <kbd key={k} className="kbd">
                    {k}
                  </kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
