import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Headphones, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FEATURED_RECITERS, getReciterById } from '../services/quranApi';
import type { QuranReciter } from '../types/quran';

interface ReciterComboboxProps {
  value: string;
  onValueChange: (reciterId: string) => void;
  size?: 'default' | 'sm';
  preferredSide?: 'top' | 'bottom';
  align?: 'start' | 'end';
  showHeadphonesIcon?: boolean;
  showArabicInTrigger?: boolean;
  className?: string;
  ariaLabel?: string;
  placeholder?: string;
}

/**
 * Normalizes Latin and Arabic strings so searches like "dosari", "al-dosari",
 * "bukhatir", "الحذيفي", or "العفاسي" match forgivingly.
 */
function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g, '') // strip Latin & Arabic diacritics
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[-_.'`’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesReciter(reciter: QuranReciter, rawQuery: string): boolean {
  const q = normalizeSearchText(rawQuery);
  if (!q) return true;

  const haystack = normalizeSearchText(
    `${reciter.englishName} ${reciter.arabicName} ${reciter.style ?? ''} ${reciter.identifier.replace(/^ar\./, '')}`
  );
  const compactHaystack = haystack.replace(/\s+/g, '');

  const tokens = q.split(' ');
  return tokens.every(
    (token) => haystack.includes(token) || compactHaystack.includes(token)
  );
}

interface FloatingCoords {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
}

export const ReciterCombobox: React.FC<ReciterComboboxProps> = ({
  value,
  onValueChange,
  size = 'default',
  preferredSide = 'bottom',
  align = 'start',
  showHeadphonesIcon = false,
  showArabicInTrigger = false,
  className,
  ariaLabel = 'Choose Quran Reciter',
  placeholder = 'Select reciter...',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMobileSheet, setIsMobileSheet] = useState(false);
  const [coords, setCoords] = useState<FloatingCoords | null>(null);

  const listboxId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const selectedReciter = useMemo(() => getReciterById(value), [value]);

  const filteredReciters = useMemo(
    () => FEATURED_RECITERS.filter((r) => matchesReciter(r, query)),
    [query]
  );

  const closeMenu = (restoreFocus = false) => {
    setOpen(false);
    setQuery('');
    if (restoreFocus) {
      window.setTimeout(() => triggerRef.current?.focus(), 0);
    }
  };

  const handleSelect = (reciterId: string) => {
    onValueChange(reciterId);
    closeMenu(true);
  };

  // Compute desktop popover placement or mobile bottom sheet mode
  useEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      const mobile = window.innerWidth <= 640;
      setIsMobileSheet(mobile);
      if (mobile || !triggerRef.current) {
        setCoords(null);
        return;
      }

      const rect = triggerRef.current.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const margin = 12;
      const desiredWidth = Math.min(vw - margin * 2, Math.max(rect.width, 320));

      let left = align === 'end' ? rect.right - desiredWidth : rect.left;
      left = Math.max(margin, Math.min(left, vw - desiredWidth - margin));

      const spaceBelow = vh - rect.bottom - margin - 6;
      const spaceAbove = rect.top - margin - 6;

      let openUp = preferredSide === 'top';
      if (openUp && spaceAbove < 260 && spaceBelow > spaceAbove) {
        openUp = false;
      } else if (!openUp && spaceBelow < 260 && spaceAbove > spaceBelow) {
        openUp = true;
      }

      if (openUp) {
        setCoords({
          bottom: vh - rect.top + 6,
          left,
          width: desiredWidth,
          maxHeight: Math.min(390, Math.max(200, spaceAbove)),
        });
      } else {
        setCoords({
          top: rect.bottom + 6,
          left,
          width: desiredWidth,
          maxHeight: Math.min(390, Math.max(200, spaceBelow)),
        });
      }
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, preferredSide, align]);

  // Focus search input and highlight currently selected reciter when opened
  useEffect(() => {
    if (!open) return;

    const selectedIdx = FEATURED_RECITERS.findIndex((r) => r.identifier === value);
    setActiveIndex(selectedIdx >= 0 ? selectedIdx : 0);

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
      const activeEl = listRef.current?.querySelector<HTMLElement>(
        '[data-selected="true"]'
      );
      activeEl?.scrollIntoView({ block: 'nearest' });
    }, 20);

    return () => window.clearTimeout(focusTimer);
  }, [open, value]);

  // Reset highlight to top when filter text changes
  useEffect(() => {
    if (!open) return;
    setActiveIndex(0);
  }, [query, open]);

  // Scroll keyboard-highlighted option into view
  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector<HTMLElement>(
      `[data-option-index="${activeIndex}"]`
    );
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      closeMenu(false);
    };

    const handleGlobalKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu(true);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleGlobalKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleGlobalKey);
    };
  }, [open]);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Prevent reader global hotkeys (Space, Arrows, M, F) from firing while searching
    e.stopPropagation();

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredReciters.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filteredReciters.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredReciters.length > 0) {
        setActiveIndex(
          (prev) => (prev - 1 + filteredReciters.length) % filteredReciters.length
        );
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const picked = filteredReciters[activeIndex] ?? filteredReciters[0];
      if (picked) {
        handleSelect(picked.identifier);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeMenu(true);
    }
  };

  const renderPanelContent = () => (
    <>
      {isMobileSheet && (
        <div className="reciter-sheet-header">
          <div className="reciter-sheet-handle" aria-hidden="true" />
          <div className="reciter-sheet-title-row">
            <span className="reciter-sheet-title">
              <Headphones size={15} />
              <span>Choose Reciter ({FEATURED_RECITERS.length})</span>
            </span>
            <button
              type="button"
              className="reciter-sheet-close"
              onClick={() => closeMenu(true)}
              aria-label="Close reciter picker"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Search / Autocomplete Input */}
      <div className="reciter-search-box">
        <Search size={15} className="reciter-search-icon" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-label="Search reciters by name or style"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleInputKeyDown}
          placeholder="Type reciter name (e.g. Dosari, Bukhatir, Minshawi)..."
          className="reciter-search-input"
          autoComplete="off"
          spellCheck={false}
        />
        {query && (
          <button
            type="button"
            className="reciter-search-clear"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label="Clear reciter search"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className="reciter-count-strip">
        <span>
          {query.trim()
            ? `${filteredReciters.length} ${
                filteredReciters.length === 1 ? 'match' : 'matches'
              }`
            : `${FEATURED_RECITERS.length} verified reciters`}
        </span>
        {!isMobileSheet && <span className="reciter-kbd-hint">↑↓ · Enter</span>}
      </div>

      {/* Filtered Reciters List */}
      <div
        ref={listRef}
        id={listboxId}
        role="listbox"
        aria-label="Quran Reciters"
        className="reciter-options-list"
      >
        {filteredReciters.length === 0 ? (
          <div className="reciter-empty-state">
            No reciter matches <strong>“{query.trim()}”</strong>. Try searching by surname or
            style (e.g. <em>Hudhaify</em>, <em>Warsh</em>, <em>Mujawwad</em>).
          </div>
        ) : (
          filteredReciters.map((reciter, idx) => {
            const isSelected = reciter.identifier === value;
            const isActive = idx === activeIndex;
            const showStyleTag =
              reciter.style && reciter.style !== 'Murattal';

            return (
              <button
                key={reciter.identifier}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-selected={isSelected ? 'true' : undefined}
                data-option-index={idx}
                className={cn(
                  'reciter-option-item',
                  isActive && 'reciter-option-active',
                  isSelected && 'reciter-option-selected'
                )}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleSelect(reciter.identifier)}
              >
                <div className="reciter-option-main">
                  <div className="reciter-option-name-row">
                    <span className="reciter-option-en">{reciter.englishName}</span>
                    {showStyleTag && (
                      <span className="reciter-style-pill">{reciter.style}</span>
                    )}
                  </div>
                  <span className="reciter-option-ar" dir="rtl" lang="ar">
                    {reciter.arabicName}
                  </span>
                </div>
                <span className="reciter-option-check" aria-hidden="true">
                  {isSelected && <Check size={15} />}
                </span>
              </button>
            );
          })
        )}
      </div>
    </>
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        data-size={size}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'flex w-fit items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium whitespace-nowrap text-foreground shadow-xs transition-[color,box-shadow,border-color] outline-none hover:border-ring/60 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50',
          size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9',
          className
        )}
      >
        <span className="flex min-w-0 flex-1 items-center justify-between gap-2 truncate">
          <span className="flex min-w-0 items-center gap-1.5 truncate">
            {showHeadphonesIcon && (
              <Headphones size={13} className="shrink-0 text-muted-foreground" />
            )}
            <span className="truncate">
              {selectedReciter ? selectedReciter.englishName : placeholder}
            </span>
          </span>
          {showArabicInTrigger && selectedReciter && (
            <span
              className="hidden shrink-0 text-xs font-normal text-muted-foreground sm:inline"
              dir="rtl"
              lang="ar"
            >
              {selectedReciter.arabicName}
            </span>
          )}
        </span>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 opacity-65 transition-transform duration-150',
            open && 'rotate-180'
          )}
        />
      </button>

      {open &&
        createPortal(
          isMobileSheet ? (
            <div className="reciter-sheet-backdrop" role="presentation">
              <div
                ref={panelRef}
                className="reciter-sheet-panel"
                role="dialog"
                aria-modal="true"
                aria-label={ariaLabel}
              >
                {renderPanelContent()}
              </div>
            </div>
          ) : (
            <div
              ref={panelRef}
              className="reciter-popover-panel"
              style={
                coords
                  ? {
                      position: 'fixed',
                      top: coords.top,
                      bottom: coords.bottom,
                      left: coords.left,
                      width: coords.width,
                      maxHeight: coords.maxHeight,
                    }
                  : {
                      position: 'fixed',
                      visibility: 'hidden',
                    }
              }
            >
              {renderPanelContent()}
            </div>
          ),
          document.body
        )}
    </>
  );
};
