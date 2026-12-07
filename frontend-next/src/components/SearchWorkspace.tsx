'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Hash, Loader2, Mic, Search, Sparkles } from 'lucide-react';
import { VoiceSearch } from './VoiceSearch';
import type { SearchMode } from '@/types/healthcode';
import styles from './SearchWorkspace.module.css';

interface SuggestionItem {
  label: string;
  code: string;
  source: 'NAMASTE' | 'ICD-11';
  systemOrModule: string;
  subtitle: string;
}

interface SearchWorkspaceProps {
  onTranslate: (query: string, mode: SearchMode) => void;
  isLoading: boolean;
  initialQuery?: string;
}

const SAMPLE_QUERIES = [
  { label: 'Amavata (Ayurveda)', query: 'Amavata', mode: 'disease' as SearchMode },
  { label: 'SR11 (AAA-1) (Exact Code)', query: 'SR11 (AAA-1)', mode: 'code' as SearchMode },
  { label: 'SK00 (ICD-11 TM2)', query: 'SK00', mode: 'code' as SearchMode },
  { label: 'joint pain & inflammation', query: 'joint pain and inflammation', mode: 'disease' as SearchMode },
  { label: 'Vali Kalliral Noy (Siddha)', query: 'Vali Kalliral Noy', mode: 'disease' as SearchMode },
];

export function SearchWorkspace({ onTranslate, isLoading, initialQuery = '' }: SearchWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<'disease' | 'code' | 'voice'>('disease');
  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (activeTab === 'voice' || query.trim().length < 2) {
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/suggest?q=${encodeURIComponent(query.trim())}&mode=${activeTab}`
        );
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.suggestions || []);
        }
      } catch {
        // silent autocomplete failure
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query, activeTab]);

  const visibleSuggestions =
    activeTab === 'voice' || query.trim().length < 2 ? [] : suggestions;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || isLoading) return;
    setShowDropdown(false);
    onTranslate(query.trim(), activeTab);
  };

  const handleSelectSuggestion = (item: SuggestionItem) => {
    const selectedQuery = activeTab === 'code' ? item.code : item.label;
    setQuery(selectedQuery);
    setShowDropdown(false);
    onTranslate(selectedQuery, activeTab);
  };

  return (
    <section className={styles.workspace} aria-label="Medical Code Translation Workspace">
      <div className={styles.tabRow} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'disease'}
          onClick={() => setActiveTab('disease')}
          className={`${styles.tabBtn} ${activeTab === 'disease' ? styles.tabActive : ''}`}
        >
          <Search size={15} />
          <span>Disease Name / Symptom Search</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'code'}
          onClick={() => setActiveTab('code')}
          className={`${styles.tabBtn} ${activeTab === 'code' ? styles.tabActive : ''}`}
        >
          <Hash size={15} />
          <span>Exact Code Search (NAMASTE / ICD-11)</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'voice'}
          onClick={() => setActiveTab('voice')}
          className={`${styles.tabBtn} ${activeTab === 'voice' ? styles.tabActive : ''}`}
        >
          <Mic size={15} />
          <span>Voice Command Search</span>
        </button>
      </div>

      <div className={styles.panelBody}>
        {activeTab === 'voice' ? (
          <VoiceSearch
            onConfirmQuery={(confirmedText) => {
              setQuery(confirmedText);
              onTranslate(confirmedText, 'voice');
            }}
          />
        ) : (
          <div ref={wrapperRef} className={styles.searchContainer}>
            <form onSubmit={handleSubmit} className={styles.searchForm}>
              <div className={styles.inputWrap}>
                <Search size={18} className={styles.inputIcon} />
                <input
                  type="text"
                  value={query}
                  onFocus={() => setShowDropdown(true)}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setShowDropdown(true);
                  }}
                  placeholder={
                    activeTab === 'code'
                      ? 'Enter exact NAMASTE or ICD-11 code (e.g., SR11 (AAA-1), AAA1.1, SK00, SP11)...'
                      : 'Search Ayurveda, Siddha, Unani diseases or symptoms (diacritics optional)...'
                  }
                  className={styles.searchInput}
                  aria-label="Clinical terminology search input"
                />
              </div>

              <button
                type="submit"
                disabled={!query.trim() || isLoading}
                className={styles.submitBtn}
              >
                {isLoading ? (
                  <>
                    <Loader2 size={16} className={styles.spin} />
                    <span>Translating...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={16} />
                    <span>Translate Code</span>
                  </>
                )}
              </button>
            </form>

            {showDropdown && visibleSuggestions.length > 0 && (
              <div className={styles.dropdown} role="listbox">
                {visibleSuggestions.map((item, idx) => (
                  <button
                    key={`${item.source}-${item.code}-${idx}`}
                    type="button"
                    onClick={() => handleSelectSuggestion(item)}
                    className={styles.suggestionRow}
                  >
                    <div className={styles.suggestionLeft}>
                      <span
                        className={`${styles.sourceTag} ${
                          item.source === 'NAMASTE' ? styles.tagNam : styles.tagIcd
                        }`}
                      >
                        {item.source} · {item.systemOrModule}
                      </span>
                      <span className={styles.sugTitle}>{item.label}</span>
                      {item.subtitle && <span className={styles.sugSub}>{item.subtitle}</span>}
                    </div>
                    <div className={styles.suggestionRight}>
                      <span className={`mono ${styles.sugCode}`}>{item.code}</span>
                      <ArrowRight size={14} />
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div className={styles.sampleRow}>
              <span className={styles.sampleLabel}>Quick clinical lookups:</span>
              {SAMPLE_QUERIES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => {
                    setActiveTab(s.mode === 'code' ? 'code' : 'disease');
                    setQuery(s.query);
                    setShowDropdown(false);
                    onTranslate(s.query, s.mode);
                  }}
                  className={styles.sampleChip}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
