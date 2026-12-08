'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowLeftRight } from 'lucide-react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { SearchWorkspace } from '@/components/SearchWorkspace';
import { TranslationResult } from '@/components/TranslationResult';
import { useToast } from '@/components/ToastProvider';
import type { ActivityLogEntry, SearchMode, TranslateApiResponse } from '@/types/healthcode';
import styles from './translate.module.css';

function TranslateContent() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') || '';
  const [isLoading, setIsLoading] = useState(Boolean(initialQ.trim()));
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<TranslateApiResponse | null>(null);
  const [recent, setRecent] = useState<ActivityLogEntry[]>([]);
  const { showToast } = useToast();
  const router = useRouter();

  // Recent real searches (newest first, one per query) for the idle screen
  useEffect(() => {
    let active = true;
    fetch('/api/logs?limit=50')
      .then((r) => r.json())
      .then((json: { items?: ActivityLogEntry[] }) => {
        if (!active) return;
        const seen = new Set<string>();
        const items = (json.items || []).filter((l) => {
          const q = (l.query || '').trim().toLowerCase();
          const isSearch = l.action === 'TRANSLATE_CODE' || l.action === 'VOICE_QUERY' || l.action === 'EXACT_CODE_LOOKUP';
          if (!q || !isSearch || l.isDemoSeed || seen.has(q)) return false;
          seen.add(q);
          return true;
        });
        setRecent(items.slice(0, 6));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const runTranslation = useCallback(
    async (query: string, mode: SearchMode) => {
      setIsLoading(true);
      setError(null);

      try {
        const res = await fetch(
          `/api/translate?q=${encodeURIComponent(query)}&mode=${encodeURIComponent(mode)}`
        );
        const json: TranslateApiResponse = await res.json();

        if (!res.ok || !json.success) {
          throw new Error(json.error || 'Translation request failed');
        }

        setData(json);
        if (json.results.length === 0) {
          showToast({
            title: 'No match found',
            description: `Try a different spelling or a simpler term.`,
            variant: 'info',
          });
        } else {
          showToast({
            title: 'Done',
            description: `Best match: ${json.results[0].icd11.code} (${json.results[0].confidence.level} confidence)`,
            variant: 'success',
          });
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unable to reach translation services';
        setError(msg);
        showToast({ title: 'Something went wrong', description: msg, variant: 'error' });
      } finally {
        setIsLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (!initialQ.trim()) return;
    let active = true;
    fetch(`/api/translate?q=${encodeURIComponent(initialQ.trim())}&mode=auto`)
      .then((res) => res.json())
      .then((json: TranslateApiResponse) => {
        if (active && json.success) setData(json);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialQ]);

  return (
    <div className={styles.stack}>
      <SearchWorkspace
        key={initialQ}
        onTranslate={runTranslation}
        isLoading={isLoading}
        initialQuery={initialQ}
      />

      {error && (
        <div className={styles.errorCard} role="alert">
          <AlertCircle size={18} />
          <div>
            {error}
          </div>
        </div>
      )}

      {isLoading && (
        <div className={styles.loadingCard} role="status">
          <div className={styles.spinner} />
          <strong>Finding the best match…</strong>
        </div>
      )}

      {!isLoading && data && data.results.length > 0 && (
        <TranslationResult
          results={data.results}
          backendStatus={data.backendStatus}
          latencyMs={data.latencyMs}
          agentic={data.agentic}
        />
      )}

      {!isLoading && !data && !error && recent.length > 0 && (
        <section className={styles.recent}>
          <h3 className={styles.recentTitle}>Recent</h3>
          <ul className={styles.recentList}>
            {recent.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  className={styles.recentRow}
                  onClick={() => router.push(`/translate?q=${encodeURIComponent(l.query || '')}`)}
                >
                  <span className={styles.recentQuery}>{l.query}</span>
                  <span className={`mono ${styles.recentCodes}`}>
                    {l.namasteCode && l.icdCode ? `${l.namasteCode} → ${l.icdCode}` : ''}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!isLoading && data && data.results.length === 0 && !error && (
        <div className={styles.emptyCard}>
          <ArrowLeftRight size={30} />
          <h3>No match found</h3>
          <p>{data.noMatchReason || `Nothing matched “${data.query}”.`} Try a disease name, a symptom or a code.</p>
        </div>
      )}

          </div>
  );
}

export default function TranslatePage() {
  return (
    <DashboardLayout
      title="Translate"
    >
      <Suspense fallback={<div className="skeleton" style={{ height: 260 }} />}>
        <TranslateContent />
      </Suspense>
    </DashboardLayout>
  );
}
