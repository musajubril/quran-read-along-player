import React, { useMemo, useState } from 'react';
import { CheckCircle2, Circle, Play, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import type { SurahProgressMap, SurahSummary } from '../types/quran';

interface QuranSurahDrawerProps {
  open: boolean;
  surahs: SurahSummary[];
  activeSurahNumber: number | null;
  bookmarkedSurahNumber: number | null;
  completedSurahs: number[];
  surahProgressMap: SurahProgressMap;
  onClose: () => void;
  onSelectSurah: (surah: SurahSummary) => void;
  onToggleCompleted: (surahNumber: number) => void;
}

export const QuranSurahDrawer: React.FC<QuranSurahDrawerProps> = ({
  open,
  surahs,
  activeSurahNumber,
  bookmarkedSurahNumber,
  completedSurahs,
  surahProgressMap,
  onClose,
  onSelectSurah,
  onToggleCompleted,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'remaining' | 'completed'>('all');

  const completedSet = useMemo(() => new Set(completedSurahs), [completedSurahs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return surahs.filter((s) => {
      const isDone = completedSet.has(s.number);
      if (filter === 'completed' && !isDone) return false;
      if (filter === 'remaining' && isDone) return false;
      if (!q) return true;
      return (
        String(s.number).includes(q) ||
        s.englishName.toLowerCase().includes(q) ||
        s.englishNameTranslation.toLowerCase().includes(q) ||
        s.name.includes(query.trim())
      );
    });
  }, [surahs, query, filter, completedSet]);

  const completedCount = surahs.filter((s) => completedSet.has(s.number)).length;
  const overallPercent =
    surahs.length > 0 ? Math.round((completedCount / surahs.length) * 100) : 0;

  if (!open) return null;

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Quran Surahs Drawer"
      onClick={onClose}
    >
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div>
            <h2 className="drawer-title">114 Surahs</h2>
            <p className="drawer-subtitle">
              {completedCount} of {surahs.length} completed ({overallPercent}%)
            </p>
          </div>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Close Surahs drawer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-overall-progress">
          <div className="progress-track">
            <div
              className="progress-fill progress-fill-teal"
              style={{ width: `${overallPercent}%` }}
            />
          </div>
        </div>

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
                  ? `All (${surahs.length})`
                  : tab === 'remaining'
                    ? `Left (${surahs.length - completedCount})`
                    : `Done (${completedCount})`}
              </button>
            ))}
          </div>
        </div>

        <div className="drawer-list">
          {filtered.length === 0 ? (
            <div className="drawer-empty">No Surahs match your search.</div>
          ) : (
            filtered.map((surah) => {
              const isActive = activeSurahNumber === surah.number;
              const isBookmarked = bookmarkedSurahNumber === surah.number;
              const isDone = completedSet.has(surah.number);
              const sp = surahProgressMap[surah.number];
              const pct = isDone
                ? 100
                : sp && sp.totalAyahs > 0
                  ? Math.min(100, Math.round((sp.ayahNumberInSurah / sp.totalAyahs) * 100))
                  : 0;

              return (
                <div
                  key={surah.number}
                  className={`drawer-item ${isActive ? 'drawer-item-active' : ''}`}
                >
                  <button
                    type="button"
                    className="drawer-item-check"
                    onClick={() => onToggleCompleted(surah.number)}
                    title={isDone ? 'Mark as unread' : 'Mark as completed'}
                    aria-label={
                      isDone
                        ? `Mark ${surah.englishName} as unread`
                        : `Mark ${surah.englishName} as completed`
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
                      onSelectSurah(surah);
                      onClose();
                    }}
                  >
                    <div className="drawer-item-top">
                      <span className="drawer-item-title">
                        <span className="drawer-item-num">
                          {String(surah.number).padStart(3, '0')}
                        </span>
                        <span>{surah.englishName}</span>
                      </span>
                      {isActive ? (
                        <span className="pill-playing">
                          <Play size={10} fill="currentColor" /> Reading
                        </span>
                      ) : isBookmarked ? (
                        <span className="pill-bookmark">Saved</span>
                      ) : (
                        <span className="drawer-arabic-name" dir="rtl" lang="ar">
                          {surah.name.replace(/^سُورَةُ\s*/, '')}
                        </span>
                      )}
                    </div>

                    <div className="drawer-item-sub">
                      {isDone ? (
                        <span>Completed · {surah.numberOfAyahs} Ayahs</span>
                      ) : sp && sp.ayahNumberInSurah > 1 ? (
                        <span>
                          Ayah {sp.ayahNumberInSurah} of {surah.numberOfAyahs} ({pct}%)
                        </span>
                      ) : (
                        <span>
                          {surah.englishNameTranslation} · {surah.numberOfAyahs} Ayahs
                        </span>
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
      </aside>
    </div>
  );
};
