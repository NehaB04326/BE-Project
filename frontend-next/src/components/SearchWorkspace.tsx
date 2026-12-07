'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Loader2, Mic, Search } from 'lucide-react';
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

export function SearchWorkspace({ onTranslate, isLoading, initialQuery = '' }: SearchWorkspaceProps) {
  const [voiceOpen, setVoiceOpen] = useState(false);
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
    if (query.trim().length < 2) {
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/suggest?q=${encodeURIComponent(query.trim())}&mode=auto`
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
  }, [query]);

  const visibleSuggestions = query.trim().length < 2 ? [] : suggestions;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || isLoading) return;
    setShowDropdown(false);
    onTranslate(query.trim(), 'auto');
  };

  const handleSelectSuggestion = (item: SuggestionItem) => {
    setQuery(item.label);
    setShowDropdown(false);
    onTranslate(item.label, 'auto');
  };

  return (
    <section className={styles.workspace} aria-label="Search">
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
              placeholder="Search a disease, symptom or code"
              className={styles.searchInput}
              aria-label="Search"
            />
            <button
              type="button"
              onClick={() => setVoiceOpen((v) => !v)}
              className={`${styles.micBtn} ${voiceOpen ? styles.micActive : ''}`}
              aria-label="Search by voice"
              title="Search by voice"
            >
              <Mic size={17} />
            </button>
          </div>

          <button type="submit" disabled={!query.trim() || isLoading} className={styles.submitBtn}>
            {isLoading ? <Loader2 size={16} className={styles.spin} /> : null}
            <span>{isLoading ? 'Searching' : 'Search'}</span>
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
                  <span className={styles.sugTitle}>{item.label}</span>
                  <span className={styles.sugSub}>
                    {item.source} · {item.systemOrModule}
                  </span>
                </div>
                <div className={styles.suggestionRight}>
                  <span className={`mono ${styles.sugCode}`}>{item.code}</span>
                  <ArrowRight size={14} />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {voiceOpen && (
        <div className={styles.voicePanel}>
          <VoiceSearch
            onConfirmQuery={(confirmedText) => {
              setQuery(confirmedText);
              setVoiceOpen(false);
              onTranslate(confirmedText, 'voice');
            }}
          />
        </div>
      )}
    </section>
  );
}
