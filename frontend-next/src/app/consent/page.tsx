'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { ConsentTable } from '@/components/ConsentTable';
import { useToast } from '@/components/ToastProvider';
import type { PatientConsentRecord } from '@/types/healthcode';
import styles from './consent.module.css';

export default function ConsentPage() {
  const [records, setRecords] = useState<PatientConsentRecord[]>([]);
  const [patientId, setPatientId] = useState('');
  const [patientAlias, setPatientAlias] = useState('');
  const [purpose, setPurpose] = useState('AYUSH Outpatient Dual-Coding & ABDM EHR Exchange');
  const [generalProcessing, setGeneralProcessing] = useState(true);
  const [aiAssistedMapping, setAiAssistedMapping] = useState(true);
  const [providerSharing, setProviderSharing] = useState(false);
  const [anonymizedResearch, setAnonymizedResearch] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [historyModal, setHistoryModal] = useState<PatientConsentRecord | null>(null);
  const { showToast } = useToast();

  const loadConsents = useCallback(async () => {
    try {
      const res = await fetch('/api/consent');
      if (res.ok) {
        const json = await res.json();
        setRecords(json.consents || []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/consent')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json) setRecords(json.consents || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId.trim()) {
      showToast({ title: 'Patient ID Required', description: 'Enter a patient or ABHA ID.', variant: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: patientId.trim(),
          patientAlias: patientAlias.trim() || `Patient (${patientId.trim()})`,
          purpose,
          permissions: {
            generalProcessing,
            aiAssistedMapping,
            providerSharing,
            anonymizedResearch,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to save consent');
      }
      showToast({
        title: 'Consent Saved',
        description: `Recorded active privacy permissions for ${patientId.trim()}.`,
        variant: 'success',
      });
      setPatientId('');
      setPatientAlias('');
      loadConsents();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save consent';
      showToast({ title: 'Error', description: msg, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (id: string) => {
    try {
      const res = await fetch('/api/consent', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action: 'revoke' }),
      });
      if (res.ok) {
        showToast({
          title: 'Consent Revoked',
          description: 'All data sharing and AI processing permissions have been revoked.',
          variant: 'warning',
        });
        loadConsents();
      }
    } catch {
      showToast({ title: 'Revoke Failed', description: 'Unable to revoke consent.', variant: 'error' });
    }
  };

  return (
    <DashboardLayout
      title="Patient Consent Management"
      subtitle="ABDM & DPDP Act 2023 compliant patient consent permissions and revocation audit"
    >
      <div className={styles.grid}>
        {/* Left: Consent Form */}
        <form onSubmit={handleSubmit} className={styles.formCard}>
          <div className={styles.cardHead}>
            <ShieldCheck size={18} className={styles.icon} />
            <h3>Record or Update Consent</h3>
          </div>

          <div className={styles.field}>
            <label htmlFor="consent-pid">Patient / ABHA Reference ID *</label>
            <input
              id="consent-pid"
              type="text"
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              placeholder="e.g. ABHA-27-1122-3344"
              className={styles.input}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="consent-alias">Display Alias (Privacy-Masked)</label>
            <input
              id="consent-alias"
              type="text"
              value={patientAlias}
              onChange={(e) => setPatientAlias(e.target.value)}
              placeholder="e.g. Outpatient #409 (avoid raw PII)"
              className={styles.input}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="consent-purpose">Consent Purpose</label>
            <input
              id="consent-purpose"
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className={styles.input}
            />
          </div>

          <div className={styles.checks}>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={generalProcessing}
                onChange={(e) => setGeneralProcessing(e.target.checked)}
              />
              <span>General Healthcare Data Processing (Required)</span>
            </label>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={aiAssistedMapping}
                onChange={(e) => setAiAssistedMapping(e.target.checked)}
              />
              <span>AI-Assisted NAMASTE ↔ ICD-11 Mapping</span>
            </label>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={providerSharing}
                onChange={(e) => setProviderSharing(e.target.checked)}
              />
              <span>Cross-Provider FHIR Record Sharing</span>
            </label>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={anonymizedResearch}
                onChange={(e) => setAnonymizedResearch(e.target.checked)}
              />
              <span>Anonymized Public-Health Research</span>
            </label>
          </div>

          <button type="submit" disabled={submitting} className={styles.submitBtn}>
            {submitting ? 'Saving...' : 'Save Consent Record'}
          </button>
        </form>

        {/* Right: Consent Registry */}
        <div className={styles.tableCol}>
          <div className={styles.notice}>
            Privacy Note: Records use masked aliases and reference IDs only. Seeded items are marked
            as Demo; new submissions are persisted to the local consent store.
          </div>
          <ConsentTable
            records={records}
            onRevoke={handleRevoke}
            onSelectHistory={(rec) => setHistoryModal(rec)}
          />
        </div>
      </div>

      {historyModal && (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true">
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h3>Consent Audit History — {historyModal.patientId}</h3>
              <button type="button" onClick={() => setHistoryModal(null)} className={styles.closeBtn}>
                <X size={18} />
              </button>
            </div>
            <div className={styles.histList}>
              {historyModal.history.map((h, i) => (
                <div key={i} className={styles.histRow}>
                  <div className={styles.histEvent}>{h.event}</div>
                  <div className={styles.histMeta}>
                    {new Date(h.timestamp).toLocaleString()} · Actor: {h.actor}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
