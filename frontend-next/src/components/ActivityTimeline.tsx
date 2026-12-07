'use client';

import React from 'react';
import { Activity, CheckCircle2, Flag, XCircle } from 'lucide-react';
import type { ActivityLogEntry } from '@/types/healthcode';
import styles from './ActivityTimeline.module.css';

interface ActivityTimelineProps {
  logs: ActivityLogEntry[];
  loading?: boolean;
}

const ACTION_LABELS: Record<string, string> = {
  TRANSLATE_CODE: 'Translation',
  EXACT_CODE_LOOKUP: 'Code lookup',
  VOICE_QUERY: 'Voice search',
  FHIR_BUNDLE_GENERATED: 'FHIR created',
  FHIR_BUNDLE_VALIDATED: 'FHIR checked',
  BULK_TRANSLATION: 'Bulk translation',
  CSV_UPLOAD: 'File upload',
  CLINICAL_REVIEW_FLAG: 'Flagged for review',
  CONSENT_UPDATED: 'Consent updated',
  CONSENT_REVOKED: 'Consent revoked',
};

export function ActivityTimeline({ logs, loading = false }: ActivityTimelineProps) {
  if (loading) {
    return (
      <div className={styles.list}>
        {[1, 2, 3, 4].map((k) => (
          <div key={k} className={styles.row}>
            <div className="skeleton" style={{ width: 28, height: 28, borderRadius: '50%' }} />
            <div style={{ flex: 1 }}>
              <div className="skeleton" style={{ width: '45%', height: 14, marginBottom: 6 }} />
              <div className="skeleton" style={{ width: '80%', height: 12 }} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <div className={styles.empty}>
        <Activity size={24} />
        <p>No activity events recorded yet.</p>
      </div>
    );
  }

  return (
    <div className={styles.list}>
      {logs.map((log) => (
        <div key={log.id} className={styles.row}>
          <div
            className={`${styles.statusIcon} ${
              log.status === 'Success'
                ? styles.stSuccess
                : log.status === 'Flagged'
                ? styles.stFlagged
                : styles.stFailed
            }`}
          >
            {log.status === 'Success' && <CheckCircle2 size={15} />}
            {log.status === 'Flagged' && <Flag size={15} />}
            {log.status === 'Failed' && <XCircle size={15} />}
          </div>

          <div className={styles.content}>
            <div className={styles.top}>
              <span className={styles.actionTag}>{ACTION_LABELS[log.action] || log.action}</span>
              {log.isDemoSeed && <span className={styles.demoTag}>Demo Seed</span>}
              <span className={styles.time}>
                {new Date(log.timestamp).toLocaleString()}
              </span>
            </div>
            <p className={styles.details}>{log.details}</p>
            {(log.namasteCode || log.icdCode) && (
              <div className={styles.codes}>
                {log.namasteCode && <span className={`mono ${styles.codePill}`}>NAMASTE: {log.namasteCode}</span>}
                {log.icdCode && <span className={`mono ${styles.codePill}`}>ICD-11: {log.icdCode}</span>}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
