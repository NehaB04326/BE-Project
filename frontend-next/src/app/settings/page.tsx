'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, Server, Shield, XCircle } from 'lucide-react';
import { DashboardLayout } from '@/components/DashboardLayout';
import type { DashboardMetrics } from '@/types/healthcode';
import styles from './settings.module.css';

export default function SettingsPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [checking, setChecking] = useState(true);

  const checkHealth = () => {
    setChecking(true);
    fetch('/api/dashboard')
      .then((r) => r.json())
      .then((d) => setMetrics(d))
      .catch(() => {})
      .finally(() => setChecking(false));
  };

  useEffect(() => {
    let active = true;
    fetch('/api/dashboard')
      .then((r) => r.json())
      .then((d) => {
        if (active) setMetrics(d);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <DashboardLayout
      title="Platform Settings & Diagnostics"
      subtitle="Backend microservice connectivity, ontology index status, and compliance configuration"
    >
      <div className={styles.grid}>
        <div className={styles.card}>
          <div className={styles.cardHead}>
            <div className={styles.headTitle}>
              <Server size={18} />
              <h3>Backend Service Connectivity</h3>
            </div>
            <button type="button" onClick={checkHealth} className={styles.refreshBtn}>
              <RefreshCw size={14} /> {checking ? 'Checking...' : 'Re-check'}
            </button>
          </div>

          <div className={styles.serviceList}>
            <div className={styles.serviceRow}>
              <div>
                <strong>Node.js + Express API Gateway</strong>
                <div className={`mono ${styles.endpoint}`}>
                  {process.env.NEXT_PUBLIC_EXPRESS_API_URL || 'http://localhost:3002/api'}
                </div>
              </div>
              <span
                className={`${styles.pill} ${
                  metrics?.backendHealth.express ? styles.online : styles.offline
                }`}
              >
                {metrics?.backendHealth.express ? (
                  <>
                    <CheckCircle2 size={14} /> Connected
                  </>
                ) : (
                  <>
                    <XCircle size={14} /> Offline / Fallback Active
                  </>
                )}
              </span>
            </div>

            <div className={styles.serviceRow}>
              <div>
                <strong>Python FastAPI Semantic Engine (all-MiniLM-L6-v2)</strong>
                <div className={`mono ${styles.endpoint}`}>http://127.0.0.1:8004</div>
              </div>
              <span
                className={`${styles.pill} ${
                  metrics?.backendHealth.fastapi ? styles.online : styles.offline
                }`}
              >
                {metrics?.backendHealth.fastapi ? (
                  <>
                    <CheckCircle2 size={14} /> Connected (384-D)
                  </>
                ) : (
                  <>
                    <XCircle size={14} /> Offline / Fallback Active
                  </>
                )}
              </span>
            </div>
          </div>
        </div>

        <div className={styles.card}>
          <div className={styles.cardHead}>
            <div className={styles.headTitle}>
              <Shield size={18} />
              <h3>Clinical Standards &amp; Terminology Coverage</h3>
            </div>
          </div>

          <div className={styles.kvList}>
            <div className={styles.kv}>
              <span>NAMASTE Canonical Entries</span>
              <strong>{metrics?.totalNamasteCodes.toLocaleString() || '4,442'}</strong>
            </div>
            <div className={styles.kv}>
              <span>WHO ICD-11 Curated Entries</span>
              <strong>{metrics?.totalIcd11Codes.toLocaleString() || '648'}</strong>
            </div>
            <div className={styles.kv}>
              <span>Embedding Dimensions</span>
              <strong className="mono">{metrics?.backendHealth.embeddingDimensions || 384}-D</strong>
            </div>
            <div className={styles.kv}>
              <span>Confidence Tier Thresholds</span>
              <strong>High &ge; 0.75 · Medium 0.45–0.74 · Low &lt; 0.45</strong>
            </div>
            <div className={styles.kv}>
              <span>HL7 Standard</span>
              <strong>FHIR Release 4 (R4) Collection Bundle</strong>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
