'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeftRight, Search, X } from 'lucide-react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { ColumnDef, DataTable } from '@/components/DataTable';
import type { ICD11Record, NamasteRecord } from '@/types/healthcode';
import styles from './explorer.module.css';

type ExplorerNamasteRow = NamasteRecord;
type ExplorerIcdRow = ICD11Record & { parentCategory?: string | null };
type SelectedRecordState =
  | { kind: 'namaste'; data: ExplorerNamasteRow }
  | { kind: 'icd11'; data: ExplorerIcdRow }
  | null;

export default function ExplorerPage() {
  const [dataset, setDataset] = useState<'namaste' | 'icd11'>('namaste');
  const [query, setQuery] = useState('');
  const [systemFilter, setSystemFilter] = useState('all');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'code' | 'name'>('code');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<Array<ExplorerNamasteRow | ExplorerIcdRow>>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedRecord, setSelectedRecord] = useState<SelectedRecordState>(null);
  const router = useRouter();

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        dataset,
        q: query.trim(),
        system: systemFilter,
        module: moduleFilter,
        sort: sortBy,
        page: String(page),
        limit: '20',
      });
      const res = await fetch(`/api/explorer?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setItems(json.items || []);
        setTotal(json.total || 0);
        setTotalPages(json.totalPages || 1);
      }
    } finally {
      setLoading(false);
    }
  }, [dataset, query, systemFilter, moduleFilter, sortBy, page]);

  useEffect(() => {
    const timer = setTimeout(fetchRecords, 180);
    return () => clearTimeout(timer);
  }, [fetchRecords]);

  const namasteColumns: ColumnDef<NamasteRecord>[] = [
    {
      key: 'code',
      header: 'NAMASTE Code',
      width: '145px',
      render: (r) => <span className={`mono ${styles.codeBadge}`}>{r.code}</span>,
    },
    {
      key: 'system',
      header: 'System',
      width: '110px',
      render: (r) => <span className={styles.sysPill}>{r.system}</span>,
    },
    {
      key: 'name',
      header: 'Disease Name & Vernacular',
      render: (r) => (
        <div>
          <div className={styles.rowTitle}>{r.name}</div>
          {(r.original_term || r.vernacular) && (
            <div className={styles.rowSub}>
              {r.original_term} {r.vernacular ? `· ${r.vernacular}` : ''}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'definition',
      header: 'Official Definition',
      render: (r) => (
        <div className={styles.defCell}>{r.definition || r.english_name || '—'}</div>
      ),
    },
  ];

  const icdColumns: ColumnDef<ICD11Record & { parentCategory?: string | null }>[] = [
    {
      key: 'code',
      header: 'ICD-11 Code',
      width: '120px',
      render: (r) => <span className={`mono ${styles.codeBadgeBlue}`}>{r.code}</span>,
    },
    {
      key: 'classification',
      header: 'Module',
      width: '90px',
      render: (r) => (
        <span className={r.classification === 'TM2' ? styles.tm2Pill : styles.mmsPill}>
          {r.classification}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Official Title',
      render: (r) => (
        <div>
          <div className={styles.rowTitle}>{r.name}</div>
          {r.parentCategory && <div className={styles.rowSub}>Parent: {r.parentCategory}</div>}
        </div>
      ),
    },
    {
      key: 'synonyms',
      header: 'Index Synonyms',
      render: (r) => <div className={styles.defCell}>{r.synonyms || '—'}</div>,
    },
  ];

  return (
    <DashboardLayout
      title="Disease Code Explorer"
      subtitle="Server-paginated search across 4,442 NAMASTE and 648 ICD-11 entries"
    >
      {/* Controls Card */}
      <div className={styles.controlsCard}>
        <div className={styles.tabs}>
          <button
            type="button"
            onClick={() => {
              setDataset('namaste');
              setPage(1);
              setSelectedRecord(null);
            }}
            className={`${styles.tabBtn} ${dataset === 'namaste' ? styles.tabActive : ''}`}
          >
            NAMASTE Registry (4,442)
          </button>
          <button
            type="button"
            onClick={() => {
              setDataset('icd11');
              setPage(1);
              setSelectedRecord(null);
            }}
            className={`${styles.tabBtn} ${dataset === 'icd11' ? styles.tabActive : ''}`}
          >
            WHO ICD-11 Registry (648)
          </button>
        </div>

        <div className={styles.filterRow}>
          <div className={styles.searchWrap}>
            <Search size={16} className={styles.searchIcon} />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={`Search ${dataset === 'namaste' ? 'NAMASTE codes, Sanskrit/Tamil/Arabic terms, definitions' : 'ICD-11 codes, titles, synonyms'}...`}
              className={styles.searchInput}
            />
          </div>

          {dataset === 'namaste' ? (
            <select
              value={systemFilter}
              onChange={(e) => {
                setSystemFilter(e.target.value);
                setPage(1);
              }}
              className={styles.select}
              aria-label="Filter by medicine system"
            >
              <option value="all">All Systems (Ayurveda, Siddha, Unani)</option>
              <option value="Ayurveda">Ayurveda</option>
              <option value="Siddha">Siddha</option>
              <option value="Unani">Unani</option>
            </select>
          ) : (
            <select
              value={moduleFilter}
              onChange={(e) => {
                setModuleFilter(e.target.value);
                setPage(1);
              }}
              className={styles.select}
              aria-label="Filter by ICD-11 module"
            >
              <option value="all">All Modules (TM2 &amp; MMS)</option>
              <option value="TM2">TM2 (Chapter 26)</option>
              <option value="MMS">MMS (Biomedical)</option>
            </select>
          )}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'code' | 'name')}
            className={styles.select}
            aria-label="Sort results"
          >
            <option value="code">Sort by Code</option>
            <option value="name">Sort by Disease Name</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className={styles.tableWrap}>
        {dataset === 'namaste' ? (
          <DataTable
            columns={namasteColumns}
            data={items as ExplorerNamasteRow[]}
            loading={loading}
            page={page}
            totalPages={totalPages}
            totalItems={total}
            onPageChange={setPage}
            onRowClick={(r) => setSelectedRecord({ kind: 'namaste', data: r })}
            getRowKey={(r, i) => `${r.code}-${i}`}
          />
        ) : (
          <DataTable
            columns={icdColumns}
            data={items as ExplorerIcdRow[]}
            loading={loading}
            page={page}
            totalPages={totalPages}
            totalItems={total}
            onPageChange={setPage}
            onRowClick={(r) => setSelectedRecord({ kind: 'icd11', data: r })}
            getRowKey={(r, i) => `${r.code}-${i}`}
          />
        )}
      </div>

      {/* Detail Modal when row clicked */}
      {selectedRecord && (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true">
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <div>
                <span className={`mono ${styles.codeBadge}`}>
                  {selectedRecord.data.code}
                </span>
                <h3>{selectedRecord.data.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className={styles.closeBtn}
                aria-label="Close details"
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalBody}>
              {selectedRecord.kind === 'namaste' ? (
                <>
                  <div className={styles.detailItem}>
                    <label>Traditional System</label>
                    <p>{selectedRecord.data.system}</p>
                  </div>
                  {selectedRecord.data.vernacular && (
                    <div className={styles.detailItem}>
                      <label>Vernacular Script</label>
                      <p>{selectedRecord.data.vernacular}</p>
                    </div>
                  )}
                  <div className={styles.detailItem}>
                    <label>Original Term</label>
                    <p>{selectedRecord.data.original_term || '—'}</p>
                  </div>
                  <div className={styles.detailItem}>
                    <label>Official Registry Definition</label>
                    <p>{selectedRecord.data.definition || selectedRecord.data.english_name || '—'}</p>
                  </div>
                  <div className={styles.detailItem}>
                    <label>Synonyms</label>
                    <p>{(selectedRecord.data.synonyms || []).join(', ') || '—'}</p>
                  </div>
                </>
              ) : (
                <>
                  <div className={styles.detailItem}>
                    <label>Classification Module</label>
                    <p>{selectedRecord.data.classification}</p>
                  </div>
                  {selectedRecord.data.parentCategory && (
                    <div className={styles.detailItem}>
                      <label>Parent Category</label>
                      <p>{selectedRecord.data.parentCategory}</p>
                    </div>
                  )}
                  <div className={styles.detailItem}>
                    <label>Official Synonyms</label>
                    <p>{selectedRecord.data.synonyms || '—'}</p>
                  </div>
                  {selectedRecord.data.problem && (
                    <div className={styles.detailItem}>
                      <label>Registry Note</label>
                      <p>{selectedRecord.data.problem}</p>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                onClick={() => router.push(`/translate?q=${encodeURIComponent(selectedRecord.data.code)}`)}
                className={styles.translateBtn}
              >
                <ArrowLeftRight size={15} /> Translate This Code
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
