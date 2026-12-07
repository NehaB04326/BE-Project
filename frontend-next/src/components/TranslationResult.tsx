'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, Copy, FileCode2, Flag, TriangleAlert } from 'lucide-react';
import { DiseaseDescription } from './DiseaseDescription';
import { AgentPipelinePanel } from './AgentPipelinePanel';
import { useToast } from './ToastProvider';
import type { AgenticInsight, MappingResult } from '@/types/healthcode';
import styles from './TranslationResult.module.css';

interface TranslationResultProps {
  results: MappingResult[];
  backendStatus: {
    fastapiOnline: boolean;
    expressOnline: boolean;
    sourceUsed: string;
  };
  latencyMs: number;
  agentic?: AgenticInsight | null;
}

export function TranslationResult({ results, agentic }: TranslationResultProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const { showToast } = useToast();
  const router = useRouter();

  const current = results[selectedIdx] || results[0];
  if (!current) return null;

  const level = current.confidence.level;
  const levelClass = level === 'High' ? styles.high : level === 'Medium' ? styles.medium : styles.low;

  // One plain sentence explaining why this pair was chosen
  const verdict = agentic?.judgeVerdicts.find(
    (v) => v.namaste_code === current.namaste.code && v.icd11_code === current.icd11.code
  );
  const reason =
    selectedIdx === 0 && agentic?.justification ? agentic.justification : verdict?.reason || '';

  const copyCodes = async () => {
    const text = `${current.namaste.code} → ${current.icd11.code}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast({ title: 'Copy failed', description: 'Clipboard not available.', variant: 'error' });
    }
  };

  const handleGenerateFHIR = () => {
    // The FHIR agent already built and validated a bundle for the top pick
    const agentBundle = selectedIdx === 0 && agentic?.fhirBundle ? agentic.fhirBundle : null;
    const bundle = agentBundle || {
      resourceType: 'Bundle',
      id: `bundle-hcb-${Date.now()}`,
      type: 'collection',
      meta: { lastUpdated: new Date().toISOString(), source: 'HealthCodeBridge' },
      entry: [
        {
          fullUrl: 'urn:uuid:patient-001',
          resource: {
            resourceType: 'Patient',
            id: 'patient-001',
            identifier: [{ system: 'https://healthid.ndhm.gov.in', value: 'ABHA-DEMO-001' }],
          },
        },
        {
          fullUrl: 'urn:uuid:condition-001',
          resource: {
            resourceType: 'Condition',
            id: 'condition-001',
            subject: { reference: 'Patient/patient-001' },
            clinicalStatus: {
              coding: [
                {
                  system: 'http://terminology.hl7.org/CodeSystem/condition-clinical',
                  code: 'active',
                  display: 'Active',
                },
              ],
            },
            code: {
              coding: [
                {
                  system: 'http://namaste.ayush.gov.in/codes',
                  code: current.namaste.code,
                  display: current.namaste.officialName,
                  userSelected: true,
                },
                {
                  system: 'http://id.who.int/icd/release/11/mms',
                  code: current.icd11.code,
                  display: current.icd11.title,
                  extension: [
                    {
                      url: 'http://healthcodebridge.org/fhir/StructureDefinition/mapping-confidence',
                      valueDecimal: current.confidence.score,
                    },
                    {
                      url: 'http://healthcodebridge.org/fhir/StructureDefinition/icd-module',
                      valueString: current.icd11.classification,
                    },
                  ],
                },
              ],
              text: `${current.namaste.officialName} / ${current.icd11.title}`,
            },
          },
        },
      ],
    };

    try {
      sessionStorage.setItem('hcb_pending_fhir_bundle', JSON.stringify(bundle, null, 2));
    } catch {
      // ignore storage errors
    }
    router.push('/fhir');
  };

  const handleFlagReview = async () => {
    try {
      const res = await fetch('/api/logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CLINICAL_REVIEW_FLAG',
          actor: 'Clinician Review Action',
          details: `Flagged ${current.namaste.code} -> ${current.icd11.code} (${current.confidence.percentage}%) for review`,
          query: current.input.rawQuery,
          namasteCode: current.namaste.code,
          icdCode: current.icd11.code,
          confidence: current.confidence.level,
          status: 'Flagged',
        }),
      });
      if (res.ok) {
        setFlaggedIds((prev) => ({ ...prev, [current.id]: true }));
        showToast({
          title: 'Sent for review',
          description: `${current.namaste.code} → ${current.icd11.code} was added to the review queue.`,
          variant: 'warning',
        });
      }
    } catch {
      showToast({ title: 'Could not flag', description: 'Please try again.', variant: 'error' });
    }
  };

  return (
    <div className={styles.wrapper}>
      {/* Answer */}
      <section className={styles.answer}>
        <div className={styles.pair}>
          <div className={styles.side}>
            <span className={styles.sideLabel}>NAMASTE · {current.namaste.system}</span>
            <span className={`mono ${styles.code}`}>{current.namaste.code}</span>
            <span className={styles.name}>{current.namaste.officialName}</span>

          </div>

          <ArrowRight size={22} className={styles.arrow} />

          <div className={styles.side}>
            <span className={styles.sideLabel}>ICD-11 · {current.icd11.classification}</span>
            <span className={`mono ${styles.code}`}>{current.icd11.code}</span>
            <span className={styles.name}>{current.icd11.title}</span>

          </div>
        </div>

        <div className={`${styles.confidence} ${levelClass}`}>
          <div className={styles.confTop}>
            <span className={styles.confLabel}>{level} match</span>
            <span className={styles.confPct}>{Math.round(current.confidence.percentage)}%</span>
          </div>
          <div className={styles.bar}>
            <div
              className={styles.barFill}
              style={{ width: `${Math.min(100, Math.max(4, current.confidence.percentage))}%` }}
            />
          </div>
        </div>

        {reason && <p className={styles.reason}>{reason}</p>}

        {level === 'Low' && (
          <div className={styles.warn}>
            <TriangleAlert size={15} />
            Low match. Please have a clinician check it.
          </div>
        )}

        <div className={styles.actions}>
          <button type="button" onClick={handleGenerateFHIR} className={styles.primaryBtn}>
            <FileCode2 size={16} /> Create FHIR
          </button>
          <button type="button" onClick={copyCodes} className={styles.btn}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={handleFlagReview}
            disabled={Boolean(flaggedIds[current.id])}
            className={styles.btn}
          >
            <Flag size={15} /> {flaggedIds[current.id] ? 'Flagged' : 'Flag'}
          </button>
        </div>
      </section>

      {/* Other matches */}
      {results.length > 1 && (
        <section className={styles.others}>
          <h3 className={styles.sectionTitle}>Other matches</h3>
          <ul className={styles.list}>
            {results.map((r, i) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => setSelectedIdx(i)}
                  className={`${styles.row} ${i === selectedIdx ? styles.rowActive : ''}`}
                >
                  <span className={`mono ${styles.rowCodes}`}>
                    {r.namaste.code} → {r.icd11.code}
                  </span>
                  <span className={styles.rowName}>{r.icd11.title}</span>
                  <span className={styles.rowPct}>{Math.round(r.confidence.percentage)}%</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <DiseaseDescription result={current} />

      {agentic && (
        <AgentPipelinePanel
          agentic={agentic}
          selectedCode={current.namaste.code}
          selectedIcd={current.icd11.code}
        />
      )}
    </div>
  );
}
