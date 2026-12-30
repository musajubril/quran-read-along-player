import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Circle,
  Headphones,
  History,
  Play,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  getSurahRevelationOrder,
  getSurahSeerahEra,
  SEERAH_ERAS,
  type SeerahEraId,
} from '../data/seerahTimeline';
import { FEATURED_RECITERS } from '../services/quranApi';
import type { SurahProgressMap, SurahSummary } from '../types/quran';

interface QuranSurahBrowserProps {
  surahs: SurahSummary[];
  isLoading: boolean;
  error: string | null;
  selectedReciterId: string;
  bookmarkedSurahNumber: number | null;
  completedSurahs: number[];
  surahProgressMap: SurahProgressMap;
  onSelectReciter: (reciterId: string) => void;
  onSelectSurah: (surah: SurahSummary) => void;
  onToggleCompleted: (surahNumber: number) => void;
  onRetryLoad: () => void;
  onResetProgress: () => void;
}

export const QuranSurahBrowser: React.FC<QuranSurahBrowserProps> = ({
  surahs,
  isLoading,
  error,
  selectedReciterId,
  bookmarkedSurahNumber,
  completedSurahs,
  surahProgressMap,
  onSelectReciter,
  onSelectSurah,
  onToggleCompleted,
  onRetryLoad,
  onResetProgress,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'meccan' | 'medinan' | 'completed'>('all');
  const [orderMode, setOrderMode] = useState<'mushaf' | 'seerah'>('mushaf');
  const [seerahEraFilter, setSeerahEraFilter] = useState<'all' | SeerahEraId>('all');

  const completedSet = useMemo(() => new Set(completedSurahs), [completedSurahs]);

  const filteredSurahs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = surahs.filter((s) => {
      const isDone = completedSet.has(s.number);
      if (filter === 'completed' && !isDone) return false;
      if (filter === 'meccan' && s.revelationType.toLowerCase() !== 'meccan') return false;
      if (filter === 'medinan' && s.revelationType.toLowerCase() !== 'medinan') return false;
      if (orderMode === 'seerah' && seerahEraFilter !== 'all') {
        if (getSurahSeerahEra(s.number).id !== seerahEraFilter) return false;
      }
      if (!q) return true;
      return (
        String(s.number).includes(q) ||
        String(s.number).padStart(3, '0').includes(q) ||
        s.englishName.toLowerCase().includes(q) ||
        s.englishNameTranslation.toLowerCase().includes(q) ||
        s.name.includes(query.trim())
      );
    });

    if (orderMode === 'seerah') {
      return [...list].sort(
        (a, b) => getSurahRevelationOrder(a.number) - getSurahRevelationOrder(b.number)
      );
    }
    return list;
  }, [surahs, query, filter, orderMode, seerahEraFilter, completedSet]);

  const activeEraInfo = useMemo(
    () =>
      seerahEraFilter === 'all'
        ? null
        : SEERAH_ERAS.find((e) => e.id === seerahEraFilter) ?? null,
    [seerahEraFilter]
  );

  const completedCount = surahs.filter((s) => completedSet.has(s.number)).length;
  const overallPercent =
    surahs.length > 0 ? Math.round((completedCount / surahs.length) * 100) : 0;

  return (
    <section className="library-section" aria-label="Built-In Quran Read-Along">
      {/* Reciter Selection Bar */}
      <div className="reciter-bar">
        <div className="reciter-bar-label">
          <Headphones size={17} />
          <div>
            <div className="reciter-bar-title">Reciter Voice</div>
            <div className="reciter-bar-sub">
              Synced ayah-by-ayah audio with live Arabic Uthmani highlighting
            </div>
          </div>
        </div>

        <div className="reciter-select-wrap">
          <Select value={selectedReciterId} onValueChange={onSelectReciter}>
            <SelectTrigger
              className="h-10 w-full bg-background border-input text-foreground font-semibold"
              aria-label="Choose Quran Reciter"
            >
              <SelectValue placeholder="Select a reciter" />
            </SelectTrigger>
            <SelectContent align="end">
              {FEATURED_RECITERS.map((r) => (
                <SelectItem key={r.identifier} value={r.identifier}>
                  <span className="flex items-center justify-between gap-3">
                    <span>{r.englishName}</span>
                    <span className="text-xs text-muted-foreground" dir="rtl" lang="ar">
                      {r.arabicName}
                    </span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Header & Search */}
      <div className="library-header">
        <div>
          <h2 className="section-heading">All 114 Surahs</h2>
          <p className="section-subheading">
            AlQuran.cloud Uthmani Script + Audio · {completedCount} of {surahs.length || 114}{' '}
            completed ({overallPercent}%)
          </p>
        </div>

        <div className="library-header-controls">
          <div className="search-input-wrap search-input-sm">
            <Search size={15} className="search-icon" />
            <Input
              type="search"
              className="pl-9"
              placeholder="Search Surah or number..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="filter-tabs" role="tablist" aria-label="Surah ordering">
            <button
              type="button"
              role="tab"
              aria-selected={orderMode === 'mushaf'}
              className={`filter-tab ${orderMode === 'mushaf' ? 'filter-tab-active' : ''}`}
              onClick={() => {
                setOrderMode('mushaf');
                setSeerahEraFilter('all');
              }}
            >
              <BookOpen size={13} /> Mushaf (1–114)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={orderMode === 'seerah'}
              className={`filter-tab ${orderMode === 'seerah' ? 'filter-tab-active' : ''}`}
              onClick={() => setOrderMode('seerah')}
            >
              <History size={13} /> Seerah Order
            </button>
          </div>

          <div className="filter-tabs" role="tablist">
            {(
              [
                ['all', 'All'],
                ['meccan', 'Meccan'],
                ['medinan', 'Medinan'],
                ['completed', 'Completed'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filter === key}
                className={`filter-tab ${filter === key ? 'filter-tab-active' : ''}`}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {(completedCount > 0 || bookmarkedSurahNumber !== null) && (
            <button
              type="button"
              className="btn-icon"
              onClick={onResetProgress}
              title="Reset Quran reading progress"
              aria-label="Reset Quran reading progress"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="library-progress-bar">
        <div className="progress-track">
          <div
            className="progress-fill progress-fill-teal"
            style={{ width: `${overallPercent}%` }}
          />
        </div>
      </div>

      {/* Chronological Seerah Era Explorer Bar */}
      {orderMode === 'seerah' && (
        <div className="seerah-browser-bar">
          <div className="seerah-era-chips" role="tablist" aria-label="Filter by Seerah era">
            <button
              type="button"
              role="tab"
              aria-selected={seerahEraFilter === 'all'}
              className={`seerah-filter-chip ${
                seerahEraFilter === 'all' ? 'seerah-filter-chip-active' : ''
              }`}
              onClick={() => setSeerahEraFilter('all')}
            >
              All 23 Years (1–114)
            </button>
            {SEERAH_ERAS.map((era) => (
              <button
                key={era.id}
                type="button"
                role="tab"
                aria-selected={seerahEraFilter === era.id}
                className={`seerah-filter-chip ${
                  seerahEraFilter === era.id ? 'seerah-filter-chip-active' : ''
                }`}
                onClick={() => setSeerahEraFilter(era.id)}
              >
                {era.shortLabel} ({era.orderRange[0]}–{era.orderRange[1]})
              </button>
            ))}
          </div>
          <p className="seerah-browser-note">
            {activeEraInfo ? (
              <>
                <strong>
                  {activeEraInfo.label} ({activeEraInfo.yearsLabel}):
                </strong>{' '}
                {activeEraInfo.summary}
              </>
            ) : (
              <>
                <strong>Chronological Revelation Order:</strong> Explore Surahs from #1 Al-Alaq
                (Cave Hira) to #114 An-Nasr (Farewell Era) alongside the life of the Prophet ﷺ.
              </>
            )}
          </p>
        </div>
      )}

      {isLoading ? (
        <div className="checking-card">
          <div className="spinner" />
          <span>Loading all 114 Surahs...</span>
        </div>
      ) : error ? (
        <div className="empty-filter-state">
          <div className="inline-alert" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
          <div style={{ marginTop: 14 }}>
            <button type="button" className="btn-primary btn-sm" onClick={onRetryLoad}>
              <RefreshCw size={14} />
              <span>Retry</span>
            </button>
          </div>
        </div>
      ) : filteredSurahs.length === 0 ? (
        <div className="empty-filter-state">No Surahs match "{query || filter}".</div>
      ) : (
        <div className="surah-grid">
          {filteredSurahs.map((surah) => {
            const isDone = completedSet.has(surah.number);
            const isBookmarked = bookmarkedSurahNumber === surah.number;
            const sp = surahProgressMap[surah.number];
            const pct = isDone
              ? 100
              : sp && sp.totalAyahs > 0
                ? Math.min(100, Math.round((sp.ayahNumberInSurah / sp.totalAyahs) * 100))
                : 0;

            const revOrder = getSurahRevelationOrder(surah.number);
            const era = getSurahSeerahEra(surah.number);

            return (
              <article
                key={surah.number}
                className={`surah-card ${isBookmarked ? 'surah-card-bookmarked' : ''} ${
                  isDone ? 'surah-card-completed' : ''
                }`}
              >
                <div className="surah-card-top">
                  <button
                    type="button"
                    className="surah-card-trigger"
                    onClick={() => onSelectSurah(surah)}
                  >
                    <span className="surah-index-badge">
                      {orderMode === 'seerah'
                        ? `#${revOrder}`
                        : String(surah.number).padStart(3, '0')}
                    </span>

                    <div className="surah-card-meta">
                      <div className="surah-card-title-row">
                        <h3 className="surah-card-title">{surah.englishName}</h3>
                        {orderMode === 'seerah' && (
                          <span className="seerah-order-tag">
                            Surah {surah.number} · {era.shortLabel}
                          </span>
                        )}
                        {isBookmarked && <span className="pill-bookmark">Last Read</span>}
                      </div>
                      <p className="surah-card-sub">
                        {surah.englishNameTranslation} · {surah.numberOfAyahs}{' '}
                        {surah.numberOfAyahs === 1 ? 'Ayah' : 'Ayahs'}
                        {!isDone && sp && sp.ayahNumberInSurah > 1
                          ? ` · Ayah ${sp.ayahNumberInSurah}`
                          : ''}
                      </p>
                    </div>

                    <span className="surah-arabic-pill" dir="rtl" lang="ar">
                      {surah.name.replace(/^سُورَةُ\s*/, '')}
                    </span>

                    <span className="surah-play-icon" aria-hidden="true">
                      <Play size={14} fill="currentColor" />
                    </span>
                  </button>

                  <button
                    type="button"
                    className="surah-check-btn"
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
                </div>

                <div className="progress-track progress-track-xs">
                  <div
                    className={`progress-fill ${
                      isDone ? 'progress-fill-emerald' : 'progress-fill-gold'
                    }`}
                    style={{ width: `${pct > 0 ? Math.max(pct, 3) : 0}%` }}
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
