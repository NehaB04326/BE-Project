'use client';

import React from 'react';
import { History, ShieldOff } from 'lucide-react';
import type { PatientConsentRecord } from '@/types/healthcode';
import styles from './ConsentTable.module.css';

interface ConsentTableProps {
  records: PatientConsentRecord[];
  onRevoke: (id: string) => void;
  onSelectHistory: (record: PatientConsentRecord) => void;
}

export function ConsentTable({
  records,
  onRevoke,
  onSelectHistory,
}: ConsentTableProps) {
  return (
    <div className={styles.wrapper}>
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Patient Reference</th>
              <th>Consent Purpose</th>
              <th>Permissions</th>
              <th>Consent Date</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {records.map((rec) => (
              <tr key={rec.id}>
                <td>
                  <div className={`mono ${styles.patientId}`}>{rec.patientId}</div>
                  <div className={styles.alias}>
                    {rec.patientAlias}{' '}
                    {rec.isDemoSeed && <span className={styles.demoPill}>Demo</span>}
                  </div>
                </td>
                <td className={styles.purpose}>{rec.purpose}</td>
                <td>
                  <div className={styles.perms}>
                    {rec.permissions.generalProcessing && <span className={styles.permTag}>Care</span>}
                    {rec.permissions.aiAssistedMapping && <span className={styles.permTag}>AI Coding</span>}
                    {rec.permissions.providerSharing && <span className={styles.permTag}>Sharing</span>}
                    {rec.permissions.anonymizedResearch && <span className={styles.permTag}>Research</span>}
                    {!rec.permissions.generalProcessing && <span className={styles.muted}>None active</span>}
                  </div>
                </td>
                <td className={styles.date}>{new Date(rec.consentDate).toLocaleDateString()}</td>
                <td>
                  <span
                    className={`${styles.statusBadge} ${
                      rec.status === 'Active' ? styles.active : styles.revoked
                    }`}
                  >
                    {rec.status}
                  </span>
                </td>
                <td>
                  <div className={styles.actions}>
                    <button
                      type="button"
                      onClick={() => onSelectHistory(rec)}
                      className={styles.histBtn}
                    >
                      <History size={13} /> History
                    </button>
                    {rec.status === 'Active' && (
                      <button
                        type="button"
                        onClick={() => onRevoke(rec.id)}
                        className={styles.revokeBtn}
                      >
                        <ShieldOff size={13} /> Revoke
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
