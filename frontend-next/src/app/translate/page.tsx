'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowLeftRight } from 'lucide-react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { SearchWorkspace } from '@/components/SearchWorkspace';
import { TranslationResult } from '@/components/TranslationResult';
import { useToast } from '@/components/ToastProvider';
import type { SearchMode, TranslateApiResponse } from '@/types/healthcode';
import styles from './translate.module.css';

function TranslateContent() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') || '';
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<TranslateApiResponse | null>(null);
  const { showToast } = useToast();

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
            title: 'No Matching Codes Found',
            description: `Try refining "${query}" or searching in Disease Explorer.`,
            variant: 'info',
          });
        } else {
          showToast({
            title: 'Translation Complete',
            description: `Mapped to ${json.results[0].icd11.code} (${json.results[0].confidence.level} confidence)`,
            variant: 'success',
          });
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unable to reach translation services';
        setError(msg);
        showToast({ title: 'Translation Failed', description: msg, variant: 'error' });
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
        if (active && json.success) {
          setData(json);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialQ]);

  return (
    <div className={styles.stack}>
      <SearchWorkspace
        onTranslate={runTranslation}
        isLoading={isLoading}
        initialQuery={initialQ}
      />

      {error && (
        <div className={styles.errorCard} role="alert">
          <AlertCircle size={18} />
          <div>
            <strong>Translation Error:</strong> {error}
          </div>
        </div>
      )}

      {isLoading && (
        <div className={styles.skeletonGrid}>
          <div className="skeleton" style={{ height: 74 }} />
          <div className={styles.skeletonDual}>
            <div className="skeleton" style={{ height: 240 }} />
            <div className="skeleton" style={{ height: 240 }} />
          </div>
          <div className="skeleton" style={{ height: 120 }} />
        </div>
      )}

      {!isLoading && data && data.results.length > 0 && (
        <TranslationResult
          results={data.results}
          backendStatus={data.backendStatus}
          latencyMs={data.latencyMs}
        />
      )}

      {!isLoading && data && data.results.length === 0 && !error && (
        <div className={styles.emptyCard}>
          <ArrowLeftRight size={30} />
          <h3>No Matching Terminology Found</h3>
          <p>
            No NAMASTE or ICD-11 entries matched &ldquo;{data.query}&rdquo;. Try entering a broader
            clinical term, disease name, or exact code.
          </p>
        </div>
      )}

      {!isLoading && !data && !error && (
        <div className={styles.emptyCard}>
          <ArrowLeftRight size={30} />
          <h3>Ready for Clinical Code Translation</h3>
          <p>
            Enter a traditional medicine diagnosis, symptom description, exact NAMASTE/ICD-11 code,
            or use Voice Command Search above to generate a verified dual-coded clinical mapping.
          </p>
        </div>
      )}
    </div>
  );
}

export default function TranslatePage() {
  return (
    <DashboardLayout
      title="Intelligent Medical Code Translation"
      subtitle="Dual-coding NAMASTE ↔ WHO ICD-11 (TM2 & MMS) with voice command and clinical narration"
    >
      <Suspense fallback={<div className="skeleton" style={{ height: 260 }} />}>
        <TranslateContent />
      </Suspense>
    </DashboardLayout>
  );
}
