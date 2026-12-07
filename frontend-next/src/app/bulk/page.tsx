'use client';

import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  Flag,
  Play,
  XCircle,
} from 'lucide-react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { FileUploader } from '@/components/FileUploader';
import { StatCard } from '@/components/StatCard';
import { useToast } from '@/components/ToastProvider';
import type { ConfidenceLevel } from '@/types/healthcode';
import styles from './bulk.module.css';

interface BulkRow {
  rowNum: number;
  inputQuery: string;
  namasteCode: string;
  namasteName: string;
  icdCode: string;
  icdTitle: string;
  module: string;
  confidence: ConfidenceLevel | '—';
  score: number;
  status: 'Pending' | 'Mapped' | 'Needs Review' | 'Failed';
  error?: string;
}

export default function BulkTranslationPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rows, setRows] = useState<BulkRow[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploadingDb, setIsUploadingDb] = useState(false);
  const [progress, setProgress] = useState(0);
  const { showToast } = useToast();

  const extractQueryFromObject = (obj: Record<string, unknown>): string => {
    const keys = Object.keys(obj);
    const preferred = [
      'query',
      'code',
      'namaste_code',
      'NAMC_CODE',
      'Code',
      'disease',
      'name',
      'preferred_term',
      'sanskrit_name',
      'diagnosis',
      'symptom',
    ];
    for (const p of preferred) {
      const foundKey = keys.find((k) => k.toLowerCase() === p.toLowerCase());
      if (foundKey && String(obj[foundKey] ?? '').trim()) {
        return String(obj[foundKey]).trim();
      }
    }
    const firstVal = keys.map((k) => String(obj[k] ?? '').trim()).find(Boolean);
    return firstVal || '';
  };

  const handleFileSelected = async (file: File) => {
    setValidationError(null);
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !['csv', 'xlsx', 'xls'].includes(ext)) {
      setValidationError('Unsupported file format. Please upload a .csv, .xlsx, or .xls file.');
      return;
    }

    setSelectedFile(file);
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheetName = wb.SheetNames[0];
      if (!sheetName) {
        throw new Error('The uploaded workbook contains no sheets.');
      }
      const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName], {
        defval: '',
      });

      if (rawJson.length === 0) {
        throw new Error('The uploaded file contains 0 data rows.');
      }

      const parsed: BulkRow[] = rawJson
        .slice(0, 200)
        .map((r, i) => ({
          rowNum: i + 1,
          inputQuery: extractQueryFromObject(r),
          namasteCode: '—',
          namasteName: '—',
          icdCode: '—',
          icdTitle: '—',
          module: '—',
          confidence: '—' as const,
          score: 0,
          status: 'Pending' as const,
        }))
        .filter((r) => r.inputQuery.length > 0);

      if (parsed.length === 0) {
        throw new Error('No non-empty diagnostic codes or terms were found in the uploaded rows.');
      }

      setRows(parsed);
      setProgress(0);
      showToast({
        title: 'File Validated',
        description: `Loaded ${parsed.length} valid records from ${file.name}.`,
        variant: 'success',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to parse spreadsheet.';
      setValidationError(msg);
      setRows([]);
    }
  };

  const handleDownloadSample = () => {
    const csv = [
      'Code,Disease_Query',
      'SR11 (AAA-1),Accumulation of Vata pattern',
      ',Amavata with joint pain and inflammation',
      'AAA1.1,Vali Kalliral Noy',
      'SK00,Cephalalgia disorder',
      'O-6,Innate humour',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'healthcode-bridge-bulk-sample.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const startBulkTranslation = async () => {
    if (rows.length === 0 || isProcessing) return;
    setIsProcessing(true);
    setProgress(0);

    const updated = [...rows];
    let mappedCount = 0;
    let reviewCount = 0;
    let failedCount = 0;

    for (let i = 0; i < updated.length; i++) {
      try {
        const res = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ q: updated[i].inputQuery, mode: 'auto', skipLog: true }),
        });
        const json = await res.json();
        const top = json?.results?.[0];

        if (res.ok && top) {
          const needsReview = top.confidence.level === 'Low';
          if (needsReview) reviewCount += 1;
          else mappedCount += 1;

          updated[i] = {
            ...updated[i],
            namasteCode: top.namaste.code,
            namasteName: top.namaste.officialName,
            icdCode: top.icd11.code,
            icdTitle: top.icd11.title,
            module: top.icd11.classification,
            confidence: top.confidence.level,
            score: top.confidence.percentage,
            status: needsReview ? 'Needs Review' : 'Mapped',
          };
        } else {
          failedCount += 1;
          updated[i] = {
            ...updated[i],
            status: 'Failed',
            error: 'No matching code found',
          };
        }
      } catch {
        failedCount += 1;
        updated[i] = {
          ...updated[i],
          status: 'Failed',
          error: 'Network / backend error',
        };
      }

      setRows([...updated]);
      setProgress(Math.round(((i + 1) / updated.length) * 100));
    }

    await fetch('/api/logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'BULK_TRANSLATION',
        actor: 'Bulk Translation Engine',
        details: `Processed ${updated.length} records: ${mappedCount} mapped, ${reviewCount} needing review, ${failedCount} failed.`,
        status: failedCount === updated.length ? 'Failed' : reviewCount > 0 ? 'Flagged' : 'Success',
      }),
    }).catch(() => {});

    setIsProcessing(false);
    showToast({
      title: 'Bulk Translation Finished',
      description: `${mappedCount} mapped · ${reviewCount} need review · ${failedCount} failed`,
      variant: 'success',
    });
  };

  const handleIngestToDatabase = async () => {
    if (!selectedFile) return;
    setIsUploadingDb(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      const res = await fetch('/api/bulk/upload-namaste', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || json?.message || 'Upload rejected by Express backend');
      }
      showToast({
        title: 'Uploaded to MySQL Registry',
        description: `${json.recordsProcessed ?? 0} new NAMASTE records persisted.`,
        variant: 'success',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Ensure Express backend (:3002) and MySQL are running.';
      showToast({
        title: 'Database Upload Failed',
        description: msg,
        variant: 'error',
      });
    } finally {
      setIsUploadingDb(false);
    }
  };

  const downloadTranslatedCSV = () => {
    const ws = XLSX.utils.json_to_sheet(
      rows.map((r) => ({
        Row: r.rowNum,
        Input_Query: r.inputQuery,
        NAMASTE_Code: r.namasteCode,
        NAMASTE_Name: r.namasteName,
        ICD11_Code: r.icdCode,
        ICD11_Title: r.icdTitle,
        Module: r.module,
        Confidence_Tier: r.confidence,
        Similarity_Pct: r.score,
        Status: r.status,
      }))
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Translated_Mappings');
    XLSX.writeFile(wb, 'healthcode-bridge-translated.csv', { bookType: 'csv' });
  };

  const mappedCount = rows.filter((r) => r.status === 'Mapped').length;
  const reviewCount = rows.filter((r) => r.status === 'Needs Review').length;
  const failedCount = rows.filter((r) => r.status === 'Failed').length;

  return (
    <DashboardLayout
      title="Bulk Code Translation & Registry Ingestion"
      subtitle="Upload CSV or Excel files for batch NAMASTE ↔ ICD-11 mapping and export"
    >
      <div className={styles.topPanel}>
        <div className={styles.panelHead}>
          <div>
            <h3>Upload Spreadsheet</h3>
            <p>Supports .csv, .xlsx, and .xls files (processes up to 200 rows per batch).</p>
          </div>
          <button type="button" onClick={handleDownloadSample} className={styles.sampleBtn}>
            <Download size={14} /> Download Sample CSV
          </button>
        </div>

        <FileUploader
          selectedFile={selectedFile}
          onFileSelected={handleFileSelected}
          onClear={() => {
            setSelectedFile(null);
            setRows([]);
            setProgress(0);
            setValidationError(null);
          }}
        />

        {validationError && (
          <div className={styles.errorBanner} role="alert">
            <AlertCircle size={16} />
            <span>{validationError}</span>
          </div>
        )}

        {rows.length > 0 && (
          <div className={styles.actionRow}>
            <button
              type="button"
              onClick={startBulkTranslation}
              disabled={isProcessing}
              className={styles.primaryBtn}
            >
              <Play size={15} />
              <span>{isProcessing ? `Translating (${progress}%)...` : 'Start Bulk Translation'}</span>
            </button>

            <button
              type="button"
              onClick={handleIngestToDatabase}
              disabled={isUploadingDb || !selectedFile}
              className={styles.secondaryBtn}
            >
              <Database size={15} />
              <span>{isUploadingDb ? 'Uploading...' : 'Ingest NAMASTE CSV to Backend DB'}</span>
            </button>

            <button
              type="button"
              onClick={downloadTranslatedCSV}
              disabled={mappedCount + reviewCount === 0}
              className={styles.secondaryBtn}
            >
              <Download size={15} />
              <span>Download Translated Results</span>
            </button>
          </div>
        )}

        {(isProcessing || progress > 0) && (
          <div className={styles.progressWrap}>
            <div className={styles.progressTop}>
              <span>Processing Progress</span>
              <strong>{progress}%</strong>
            </div>
            <div className={styles.progressTrack}>
              <div className={styles.progressFill} style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}
      </div>

      {/* Summary Stats */}
      {rows.length > 0 && (
        <div className={styles.statsGrid}>
          <StatCard label="Total Records" value={rows.length} icon={Database} tone="blue" />
          <StatCard label="Successfully Mapped" value={mappedCount} icon={CheckCircle2} tone="emerald" />
          <StatCard label="Requiring Review" value={reviewCount} icon={Flag} tone="amber" />
          <StatCard label="Failed Mappings" value={failedCount} icon={XCircle} tone="teal" />
        </div>
      )}

      {/* Results Table */}
      {rows.length > 0 && (
        <div className={styles.tableCard}>
          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Input Query</th>
                  <th>NAMASTE Code &amp; Term</th>
                  <th>ICD-11 Target</th>
                  <th>Module</th>
                  <th>Confidence</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.rowNum}>
                    <td>{r.rowNum}</td>
                    <td className={styles.queryCell}>{r.inputQuery}</td>
                    <td>
                      <div className="mono" style={{ fontWeight: 700 }}>
                        {r.namasteCode}
                      </div>
                      <div className={styles.subText}>{r.namasteName}</div>
                    </td>
                    <td>
                      <div className="mono" style={{ fontWeight: 700 }}>
                        {r.icdCode}
                      </div>
                      <div className={styles.subText}>{r.icdTitle}</div>
                    </td>
                    <td>{r.module}</td>
                    <td>
                      {r.confidence !== '—' ? `${r.confidence} (${r.score}%)` : '—'}
                    </td>
                    <td>
                      <span
                        className={`${styles.statusPill} ${
                          r.status === 'Mapped'
                            ? styles.stMapped
                            : r.status === 'Needs Review'
                            ? styles.stReview
                            : r.status === 'Failed'
                            ? styles.stFailed
                            : styles.stPending
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
