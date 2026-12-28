import { useEffect } from 'react';

interface ShortcutHandlers {
  enabled: boolean;
  onTogglePlay: () => void;
  onSeekRelative: (deltaSeconds: number) => void;
  onQuickRewind: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onMarkLoopA: () => void;
  onMarkLoopB: () => void;
  onClearLoop: () => void;
  onToggleShortcutsModal?: () => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
}

export function useKeyboardShortcuts(handlers: ShortcutHandlers): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditableElement(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === '?') {
        if (handlers.onToggleShortcutsModal) {
          event.preventDefault();
          handlers.onToggleShortcutsModal();
        }
        return;
      }

      if (!handlers.enabled) return;

      switch (event.code) {
        case 'Space':
          event.preventDefault();
          handlers.onTogglePlay();
          break;
        case 'ArrowLeft':
          event.preventDefault();
          handlers.onSeekRelative(-5);
          break;
        case 'ArrowRight':
          event.preventDefault();
          handlers.onSeekRelative(5);
          break;
        case 'KeyM':
          event.preventDefault();
          handlers.onToggleMute();
          break;
        case 'KeyF':
          event.preventDefault();
          handlers.onToggleFullscreen();
          break;
        case 'KeyR':
        case 'KeyJ':
          event.preventDefault();
          handlers.onQuickRewind();
          break;
        case 'BracketLeft':
        case 'KeyA':
          event.preventDefault();
          handlers.onMarkLoopA();
          break;
        case 'BracketRight':
        case 'KeyB':
          event.preventDefault();
          handlers.onMarkLoopB();
          break;
        case 'Escape':
          handlers.onClearLoop();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlers]);
}
