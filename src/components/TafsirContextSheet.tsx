import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  Compass,
  History,
  Info,
  RefreshCw,
  ScrollText,
  Sparkles,
  X,
} from 'lucide-react';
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
} from '../data/seerahTimeline';
import {
  fetchAyahTafsir,
  fetchSurahContext,
  getTafsirEdition,
  loadPreferredTafsirEdition,
  savePreferredTafsirEdition,
  TAFSIR_EDITIONS,
  type SurahHistoricalContext,
  type TafsirEditionSlug,
} from '../services/tafsirApi';
import { toArabicIndicDigits } from '../services/quranApi';
import type { QuranAyah } from '../types/quran';

export type TafsirSheetTab = 'tafsir' | 'asbab' | 'seerah';

interface TafsirContextSheetProps {
  open: boolean;
  initialTab: TafsirSheetTab;
  surahNumber: number;
  surahEnglishName: string;
  surahArabicName?: string;
  /** Current ayah being studied (optional when opened strictly for Surah Context) */
  ayah: QuranAyah | null;
  /** Pre-fetched Al-Wahidi Asbab al-Nuzul map for the current Surah */
  asbabMap: Record<number, string>;
  hasPrevAyah?: boolean;
  hasNextAyah?: boolean;
  onPrevAyah?: () => void;
  onNextAyah?: () => void;
  onClose: () => void;
}

export const TafsirContextSheet: React.FC<TafsirContextSheetProps> = ({
  open,
  initialTab,
  surahNumber,
  surahEnglishName,
  surahArabicName,
  ayah,
  asbabMap,
  hasPrevAyah = false,
  hasNextAyah = false,
  onPrevAyah,
  onNextAyah,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<TafsirSheetTab>(initialTab);
  const [editionSlug, setEditionSlug] = useState<TafsirEditionSlug>(() =>
    loadPreferredTafsirEdition()
  );

  // Tafsir state
  const [tafsirText, setTafsirText] = useState<string>('');
  const [tafsirLoading, setTafsirLoading] = useState(false);
  const [tafsirError, setTafsirError] = useState<string | null>(null);
  const [tafsirRetryNonce, setTafsirRetryNonce] = useState(0);

  // Surah Historical / Seerah Context state
  const [surahCtx, setSurahCtx] = useState<SurahHistoricalContext | null>(null);
  const [ctxLoading, setCtxLoading] = useState(false);
  const [ctxError, setCtxError] = useState<string | null>(null);
  const [ctxRetryNonce, setCtxRetryNonce] = useState(0);

  // Sync tab when newly opened
  useEffect(() => {
    if (open) {
      setActiveTab(ayah ? initialTab : 'seerah');
    }
  }, [open, initialTab, ayah]);

  // Close cleanly on Escape key
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const revelationOrder = useMemo(() => getSurahRevelationOrder(surahNumber), [surahNumber]);
  const seerahEra = useMemo(() => getSurahSeerahEra(surahNumber), [surahNumber]);
  const currentEdition = useMemo(() => getTafsirEdition(editionSlug), [editionSlug]);

  const ayahAsbabText = ayah ? asbabMap[ayah.numberInSurah] ?? null : null;

  // Fetch single-ayah Tafsir whenever open on Tafsir tab
  useEffect(() => {
    if (!open || !ayah || activeTab !== 'tafsir') return;
    let cancelled = false;
    setTafsirLoading(true);
    setTafsirError(null);

    fetchAyahTafsir(editionSlug, surahNumber, ayah.numberInSurah)
      .then((text) => {
        if (cancelled) return;
        setTafsirText(text);
        setTafsirLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setTafsirError(
          err instanceof Error
            ? err.message
            : 'Unable to load Tafsir. Check your internet connection.'
        );
        setTafsirLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, ayah, activeTab, editionSlug, surahNumber, tafsirRetryNonce]);

  // Fetch Surah Historical Context & Life of the Prophet (ﷺ) whenever Seerah tab is viewed
  useEffect(() => {
    if (!open || activeTab !== 'seerah') return;
    let cancelled = false;
    setCtxLoading(true);
    setCtxError(null);

    fetchSurahContext(surahNumber)
      .then((ctx) => {
        if (cancelled) return;
        setSurahCtx(ctx);
        setCtxLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setCtxError(
          err instanceof Error
            ? err.message
            : 'Unable to load Surah historical background. Check your internet connection.'
        );
        setCtxLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, activeTab, surahNumber, ctxRetryNonce]);

  if (!open) return null;

  const tafsirParagraphs = tafsirText
    ? tafsirText
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  const asbabParagraphs = ayahAsbabText
    ? ayahAsbabText
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  return (
    <div
      className="tafsir-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Tafsir and Historical Context for ${surahEnglishName}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="tafsir-sheet">
        {/* Sheet Header */}
        <header className="tafsir-sheet-header">
          <div className="tafsir-header-title-wrap">
            <div className="tafsir-header-badges">
              <span className="surah-badge">
                {ayah
                  ? `${surahNumber}:${ayah.numberInSurah}`
                  : `Surah ${String(surahNumber).padStart(3, '0')}`}
              </span>
              <span className="seerah-era-pill">
                <Compass size={11} /> #{revelationOrder} of 114 · {seerahEra.shortLabel}
              </span>
            </div>
            <h2 className="tafsir-sheet-title">
              {surahEnglishName}
              {surahArabicName && (
                <span className="tafsir-title-arabic" dir="rtl" lang="ar">
                  {surahArabicName}
                </span>
              )}
            </h2>
          </div>

          <div className="tafsir-header-actions">
            {ayah && (onPrevAyah || onNextAyah) && (
              <div className="tafsir-ayah-nav">
                <button
                  type="button"
                  className="btn-icon"
                  disabled={!hasPrevAyah}
                  onClick={onPrevAyah}
                  title="Previous Ayah"
                  aria-label="Previous Ayah"
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  type="button"
                  className="btn-icon"
                  disabled={!hasNextAyah}
                  onClick={onNextAyah}
                  title="Next Ayah"
                  aria-label="Next Ayah"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            )}
            <button
              type="button"
              className="btn-icon"
              onClick={onClose}
              aria-label="Close Tafsir panel"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {/* Active Verse Arabic Preview */}
        {ayah && (
          <div className="tafsir-ayah-preview">
            <p className="tafsir-ayah-arabic" dir="rtl" lang="ar">
              {ayah.arabicText}{' '}
              <span className="ayah-ornament-num">
                ﴿{toArabicIndicDigits(ayah.numberInSurah)}﴾
              </span>
            </p>
            {ayah.translationText && (
              <p className="tafsir-ayah-translation">{ayah.translationText}</p>
            )}
          </div>
        )}

        {/* 3-Tab Switcher */}
        <div className="tafsir-tabs" role="tablist" aria-label="Study Context Tabs">
          {ayah && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'tafsir'}
              className={`tafsir-tab ${activeTab === 'tafsir' ? 'tafsir-tab-active' : ''}`}
              onClick={() => setActiveTab('tafsir')}
            >
              <BookOpenText size={14} />
              <span>Tafsir</span>
            </button>
          )}

          {ayah && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'asbab'}
              className={`tafsir-tab ${activeTab === 'asbab' ? 'tafsir-tab-active' : ''}`}
              onClick={() => setActiveTab('asbab')}
            >
              <ScrollText size={14} />
              <span>Why Revealed</span>
              {ayahAsbabText && <span className="tafsir-tab-dot" aria-hidden="true" />}
            </button>
          )}

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'seerah'}
            className={`tafsir-tab ${activeTab === 'seerah' ? 'tafsir-tab-active' : ''}`}
            onClick={() => setActiveTab('seerah')}
          >
            <History size={14} />
            <span>Life of Prophet ﷺ</span>
          </button>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="tafsir-sheet-body">
          {/* TAB 1: VERSE TAFSIR */}
          {activeTab === 'tafsir' && ayah && (
            <div className="tafsir-pane">
              <div className="tafsir-edition-bar">
                <div className="tafsir-edition-select-wrap">
                  <span className="dash-editor-label">Tafsir Edition</span>
                  <Select
                    value={editionSlug}
                    onValueChange={(val) => {
                      const next = val as TafsirEditionSlug;
                      setEditionSlug(next);
                      savePreferredTafsirEdition(next);
                    }}
                  >
                    <SelectTrigger className="w-full" aria-label="Select Tafsir Edition">
                      <SelectValue placeholder="Choose Tafsir" />
                    </SelectTrigger>
                    <SelectContent>
                      {TAFSIR_EDITIONS.map((ed) => (
                        <SelectItem key={ed.slug} value={ed.slug}>
                          {ed.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <p className="tafsir-attribution">
                  <strong>{currentEdition.author}</strong> — {currentEdition.description}
                </p>
              </div>

              {tafsirLoading ? (
                <div className="tafsir-loading">
                  <div className="spinner" />
                  <span>Loading {currentEdition.shortName}...</span>
                </div>
              ) : tafsirError ? (
                <div className="tafsir-empty-card">
                  <AlertCircle size={18} />
                  <p>{tafsirError}</p>
                  <button
                    type="button"
                    className="btn-primary btn-sm"
                    onClick={() => setTafsirRetryNonce((n) => n + 1)}
                  >
                    <RefreshCw size={14} /> Retry
                  </button>
                </div>
              ) : tafsirParagraphs.length === 0 ? (
                <div className="tafsir-empty-card">
                  <Info size={18} />
                  <p>
                    This edition groups this verse with a neighboring ayah. Try{' '}
                    <strong>Al-Mukhtasar</strong> or <strong>Tafsir Ibn Kathir</strong> above.
                  </p>
                </div>
              ) : (
                <article
                  className={`tafsir-article ${
                    currentEdition.language === 'ar' ? 'tafsir-article-arabic' : ''
                  }`}
                  dir={currentEdition.language === 'ar' ? 'rtl' : 'ltr'}
                  lang={currentEdition.language}
                >
                  {tafsirParagraphs.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </article>
              )}
            </div>
          )}

          {/* TAB 2: ASBAB AL-NUZUL (WHY REVEALED) */}
          {activeTab === 'asbab' && ayah && (
            <div className="tafsir-pane">
              <div className="tafsir-source-banner">
                <Sparkles size={15} className="shrink-0" />
                <div>
                  <strong>Asbab al-Nuzul (Occasions of Revelation)</strong>
                  <p>Classical narrations compiled by Imam Ali ibn Ahmad al-Wahidi</p>
                </div>
              </div>

              {asbabParagraphs.length > 0 ? (
                <article className="tafsir-article">
                  {asbabParagraphs.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </article>
              ) : (
                <div className="tafsir-honest-note">
                  <Info size={18} className="shrink-0" />
                  <div className="tafsir-honest-note-body">
                    <h3>No single verse-level incident recorded</h3>
                    <p>
                      Most verses of the Quran were revealed directly as timeless guidance rather
                      than in response to one specific event. Imam Al-Wahidi did not record a
                      separate occasion for Ayah {surahNumber}:{ayah.numberInSurah}.
                    </p>
                    <div className="tafsir-honest-actions">
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        onClick={() => setActiveTab('seerah')}
                      >
                        <History size={14} />
                        <span>View Life of the Prophet ﷺ for {surahEnglishName}</span>
                      </button>
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => {
                          setEditionSlug('en-tafsir-maarif-ul-quran');
                          savePreferredTafsirEdition('en-tafsir-maarif-ul-quran');
                          setActiveTab('tafsir');
                        }}
                      >
                        <BookOpenText size={14} />
                        <span>Check Ma’arif al-Qur’an Commentary</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: LIFE OF THE PROPHET (SEERAH TIMELINE & SURAH CONTEXT) */}
          {activeTab === 'seerah' && (
            <div className="tafsir-pane">
              {/* Visual 23-Year Prophetic Seerah Revelation Timeline */}
              <div className="seerah-timeline-card">
                <div className="seerah-timeline-top">
                  <div>
                    <span className="seerah-timeline-eyebrow">
                      23-Year Prophetic Revelation Timeline (610–632 CE)
                    </span>
                    <h3 className="seerah-era-heading">
                      {seerahEra.label} · {seerahEra.yearsLabel}
                    </h3>
                    <p className="seerah-era-sub">
                      Revealed <strong>#{revelationOrder} of 114</strong> Surahs ·{' '}
                      {seerahEra.missionYears} ({seerahEra.city})
                    </p>
                  </div>
                </div>

                <div className="seerah-stepper" role="list" aria-label="Prophetic Revelation Eras">
                  {SEERAH_ERAS.map((era) => {
                    const isCurrent = era.id === seerahEra.id;
                    return (
                      <div
                        key={era.id}
                        role="listitem"
                        className={`seerah-step ${isCurrent ? 'seerah-step-active' : ''}`}
                      >
                        <span className="seerah-step-dot" />
                        <span className="seerah-step-label">{era.shortLabel}</span>
                      </div>
                    );
                  })}
                </div>

                <p className="seerah-era-summary">{seerahEra.summary}</p>

                <div className="seerah-events-wrap">
                  <span className="seerah-events-title">Key Moments in the Prophet’s ﷺ Life:</span>
                  <div className="seerah-events-chips">
                    {seerahEra.keyEvents.map((ev) => (
                      <span key={ev} className="seerah-event-chip">
                        {ev}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Detailed Surah Historical Background & Period of Revelation */}
              {ctxLoading ? (
                <div className="tafsir-loading">
                  <div className="spinner" />
                  <span>Loading Surah historical background...</span>
                </div>
              ) : ctxError ? (
                <div className="tafsir-empty-card">
                  <AlertCircle size={18} />
                  <p>{ctxError}</p>
                  <button
                    type="button"
                    className="btn-primary btn-sm"
                    onClick={() => setCtxRetryNonce((n) => n + 1)}
                  >
                    <RefreshCw size={14} /> Retry
                  </button>
                </div>
              ) : surahCtx ? (
                <div className="surah-ctx-sections">
                  {surahCtx.sections.map((sec, idx) => (
                    <section key={idx} className="surah-ctx-block">
                      <h4 className="surah-ctx-heading">{sec.heading}</h4>
                      {sec.paragraphs.map((p, pIdx) => (
                        <p key={pIdx} className="surah-ctx-para">
                          {p}
                        </p>
                      ))}
                    </section>
                  ))}
                  <p className="tafsir-source-footnote">Source: {surahCtx.source}</p>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
