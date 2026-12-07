'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, Search } from 'lucide-react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { ActivityTimeline } from '@/components/ActivityTimeline';
import type { ActivityLogEntry } from '@/types/healthcode';
import styles from './logs.module.css';

export default function LogsPage() {
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q: q.trim(),
        action: actionFilter,
        status: statusFilter,
        page: String(page),
        limit: '15',
      });
      const res = await fetch(`/api/logs?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setLogs(json.items || []);
        setTotal(json.total || 0);
        setTotalPages(json.totalPages || 1);
      }
    } finally {
      setLoading(false);
    }
  }, [q, actionFilter, statusFilter, page]);

  useEffect(() => {
    const t = setTimeout(loadLogs, 150);
    return () => clearTimeout(t);
  }, [loadLogs]);

  return (
    <DashboardLayout
      title="System Activity & Audit Logs"
      subtitle="Trace translation lookups, voice queries, bulk uploads, FHIR validation, and clinical review flags"
    >
      <div className={styles.controls}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.icon} />
          <input
            type="text"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search by query, code, actor, or details..."
            className={styles.input}
          />
        </div>

        <select
          value={actionFilter}
          onChange={(e) => {
            setActionFilter(e.target.value);
            setPage(1);
          }}
          className={styles.select}
          aria-label="Filter by action"
        >
          <option value="all">All Actions</option>
          <option value="TRANSLATE_CODE">Code Translation</option>
          <option value="EXACT_CODE_LOOKUP">Exact Code Lookup</option>
          <option value="VOICE_QUERY">Voice Search Query</option>
          <option value="FHIR_BUNDLE_VALIDATED">FHIR Validated</option>
          <option value="FHIR_BUNDLE_GENERATED">FHIR Generated</option>
          <option value="BULK_TRANSLATION">Bulk Translation</option>
          <option value="CSV_UPLOAD">CSV Upload</option>
          <option value="CLINICAL_REVIEW_FLAG">Clinical Review Flag</option>
          <option value="CONSENT_UPDATED">Consent Updated</option>
          <option value="CONSENT_REVOKED">Consent Revoked</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className={styles.select}
          aria-label="Filter by status"
        >
          <option value="all">All Statuses</option>
          <option value="Success">Success</option>
          <option value="Flagged">Flagged</option>
          <option value="Failed">Failed</option>
        </select>

        <button type="button" onClick={loadLogs} className={styles.refreshBtn}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      <div className={styles.card}>
        <ActivityTimeline logs={logs} loading={loading} />

        <div className={styles.pagination}>
          <span>
            Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({total} events)
          </span>
          <div className={styles.pageBtns}>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className={styles.pageBtn}
            >
              <ChevronLeft size={14} /> Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className={styles.pageBtn}
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
