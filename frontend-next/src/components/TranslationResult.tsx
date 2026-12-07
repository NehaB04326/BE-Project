'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Copy,
  Download,
  Eye,
  FileCode2,
  Flag,
  Globe2,
  Stethoscope,
  X,
} from 'lucide-react';
import { ConfidenceIndicator } from './ConfidenceIndicator';
import { MappingVisualization } from './MappingVisualization';
import { DiseaseDescription } from './DiseaseDescription';
import { useToast } from './ToastProvider';
import type { MappingResult } from '@/types/healthcode';
import styles from './TranslationResult.module.css';

interface TranslationResultProps {
  results: MappingResult[];
  backendStatus: {
    fastapiOnline: boolean;
    expressOnline: boolean;
    sourceUsed: string;
  };
  latencyMs: number;
}

export function TranslationResult({
  results,
  backendStatus,
  latencyMs,
}: TranslationResultProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const { showToast } = useToast();
  const router = useRouter();

  const current = results[selectedIdx] || results[0];
  if (!current) return null;

  const copyText = async (text: string, label: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast({
        title: `${label} Copied`,
        description: `${text} copied to clipboard.`,
        variant: 'success',
      });
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      showToast({
        title: 'Copy Failed',
        description: 'Clipboard access unavailable.',
        variant: 'error',
      });
    }
  };

  const handleExportResult = () => {
    const blob = new Blob([JSON.stringify(current, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mapping-${current.namaste.code.replace(/[^a-zA-Z0-9_-]/g, '_')}-${current.icd11.code}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast({
      title: 'Mapping Exported',
      description: 'Downloaded clinical mapping record as JSON.',
      variant: 'success',
    });
  };

  const handleGenerateFHIR = () => {
    const bundle = {
      resourceType: 'Bundle',
      id: `bundle-hcb-${Date.now()}`,
      type: 'collection',
      meta: {
        lastUpdated: new Date().toISOString(),
        source: 'HealthCodeBridge-ClinicalTranslation',
      },
      entry: [
        {
          fullUrl: 'urn:uuid:patient-001',
          resource: {
            resourceType: 'Patient',
            id: 'patient-001',
            identifier: [
              {
                system: 'https://healthid.ndhm.gov.in',
                value: 'ABHA-DEMO-001',
              },
            ],
          },
        },
        {
          fullUrl: 'urn:uuid:condition-001',
          resource: {
            resourceType: 'Condition',
            id: 'condition-001',
            subject: {
              reference: 'Patient/patient-001',
            },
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
                    {
                      url: 'http://healthcodebridge.org/fhir/StructureDefinition/agent-routing',
                      valueString: current.confidence.routingPath,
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
          details: `Flagged ${current.namaste.code} -> ${current.icd11.code} (${current.confidence.percentage}%) for terminology verification`,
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
          title: 'Flagged for Clinical Review',
          description: `Logged ${current.namaste.code} ↔ ${current.icd11.code} in the review queue.`,
          variant: 'warning',
        });
      }
    } catch {
      showToast({
        title: 'Flag Failed',
        description: 'Could not record clinical review flag.',
        variant: 'error',
      });
    }
  };

  return (
    <div className={styles.wrapper}>
      {/* Provenance Bar & Candidate Switcher */}
      <div className={styles.metaBar}>
        <div className={styles.sourceInfo}>
          <span className={styles.sourceChip}>{backendStatus.sourceUsed}</span>
          <span className={styles.latencyText}>Latency: {latencyMs} ms</span>
        </div>

        {results.length > 1 && (
          <div className={styles.candidateTabs}>
            <span className={styles.candLabel}>Candidates:</span>
            {results.map((r, i) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedIdx(i)}
                className={`${styles.candBtn} ${selectedIdx === i ? styles.candActive : ''}`}
              >
                #{i + 1} · {r.namaste.code} ({r.confidence.percentage.toFixed(0)}%)
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Original Diagnosis Banner */}
      <div className={styles.originCard}>
        <div className={styles.originItem}>
          <span className={styles.originLabel}>Original Input</span>
          <span className={styles.originVal}>“{current.input.rawQuery}”</span>
        </div>
        <div className={styles.originItem}>
          <span className={styles.originLabel}>Input Type</span>
          <span className={styles.originVal}>{current.input.inputType}</span>
        </div>
        <div className={styles.originItem}>
          <span className={styles.originLabel}>Recognized Terminology</span>
          <span className={styles.originVal}>{current.input.recognizedTerminology}</span>
        </div>
        <div className={styles.originItem}>
          <span className={styles.originLabel}>Normalized Name</span>
          <span className={`mono ${styles.originVal}`}>{current.input.normalizedQuery}</span>
        </div>
      </div>

      {/* Side-by-Side NAMASTE & ICD-11 Mapping Cards */}
      <div className={styles.dualGrid}>
        {/* NAMASTE Card */}
        <div className={styles.mapCard}>
          <div className={styles.cardHeader}>
            <div className={styles.cardTitleGroup}>
              <div className={styles.iconNamaste}>
                <Stethoscope size={17} />
              </div>
              <div>
                <div className={styles.cardEyebrow}>Source Terminology</div>
                <h3 className={styles.cardHeading}>NAMASTE Mapping</h3>
              </div>
            </div>
            <span className={styles.systemBadge}>{current.namaste.system}</span>
          </div>

          <div className={styles.codeBox}>
            <div>
              <span className={styles.codeLabel}>NAMASTE Code</span>
              <div className={`mono ${styles.codeValue}`}>{current.namaste.code}</div>
            </div>
            <button
              type="button"
              onClick={() => copyText(current.namaste.code, 'NAMASTE Code', 'nam')}
              className={styles.copyIconBtn}
              title="Copy NAMASTE Code"
            >
              {copiedKey === 'nam' ? <Check size={15} /> : <Copy size={15} />}
            </button>
          </div>

          <div className={styles.fieldGroup}>
            <span className={styles.fieldLabel}>Official Disease Name</span>
            <div className={styles.fieldValueStrong}>{current.namaste.officialName}</div>
            {current.namaste.vernacular && (
              <div className={styles.vernacular}>{current.namaste.vernacular}</div>
            )}
          </div>

          <div className={styles.fieldGroup}>
            <span className={styles.fieldLabel}>Official Description</span>
            <p className={styles.fieldText}>{current.namaste.description}</p>
          </div>

          {current.namaste.synonyms.length > 0 && (
            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>Recorded Terminology Variants</span>
              <div className={styles.tagList}>
                {current.namaste.synonyms.slice(0, 5).map((s, i) => (
                  <span key={i} className={styles.miniTag}>
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ICD-11 Card */}
        <div className={styles.mapCard}>
          <div className={styles.cardHeader}>
            <div className={styles.cardTitleGroup}>
              <div className={styles.iconIcd}>
                <Globe2 size={17} />
              </div>
              <div>
                <div className={styles.cardEyebrow}>International Target</div>
                <h3 className={styles.cardHeading}>WHO ICD-11 Mapping</h3>
              </div>
            </div>
            <span
              className={`${styles.moduleBadge} ${
                current.icd11.classification === 'TM2' ? styles.tm2Badge : styles.mmsBadge
              }`}
            >
              {current.icd11.classification}
            </span>
          </div>

          <div className={styles.codeBox}>
            <div>
              <span className={styles.codeLabel}>ICD-11 Code</span>
              <div className={`mono ${styles.codeValue}`}>{current.icd11.code}</div>
            </div>
            <button
              type="button"
              onClick={() => copyText(current.icd11.code, 'ICD-11 Code', 'icd')}
              className={styles.copyIconBtn}
              title="Copy ICD-11 Code"
            >
              {copiedKey === 'icd' ? <Check size={15} /> : <Copy size={15} />}
            </button>
          </div>

          <div className={styles.fieldGroup}>
            <span className={styles.fieldLabel}>Official ICD-11 Title</span>
            <div className={styles.fieldValueStrong}>{current.icd11.title}</div>
          </div>

          {current.icd11.parentCategory && (
            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>Parent Category</span>
              <div className={styles.parentCat}>{current.icd11.parentCategory}</div>
            </div>
          )}

          <div className={styles.fieldGroup}>
            <span className={styles.fieldLabel}>Official Description &amp; Index Metadata</span>
            <p className={styles.fieldText}>{current.icd11.officialDescription}</p>
          </div>
        </div>
      </div>

      {/* Confidence Indicator */}
      <ConfidenceIndicator confidence={current.confidence} />

      {/* Mapping Relationship Visualization */}
      <MappingVisualization result={current} />

      {/* Expandable Clinical Description + SpeechSynthesis Narrator */}
      <DiseaseDescription result={current} />

      {/* Action Buttons Bar */}
      <div className={styles.actionBar}>
        <button
          type="button"
          onClick={() => copyText(current.namaste.code, 'NAMASTE Code', 'nam-btn')}
          className={styles.actionBtn}
        >
          <Copy size={15} /> Copy NAMASTE Code
        </button>

        <button
          type="button"
          onClick={() => copyText(current.icd11.code, 'ICD-11 Code', 'icd-btn')}
          className={styles.actionBtn}
        >
          <Copy size={15} /> Copy ICD-11 Code
        </button>

        <button type="button" onClick={() => setShowModal(true)} className={styles.actionBtn}>
          <Eye size={15} /> View Mapping Details
        </button>

        <button type="button" onClick={handleExportResult} className={styles.actionBtn}>
          <Download size={15} /> Export Result
        </button>

        <button
          type="button"
          onClick={handleFlagReview}
          disabled={Boolean(flaggedIds[current.id])}
          className={`${styles.actionBtn} ${styles.flagBtn}`}
        >
          <Flag size={15} />{' '}
          {flaggedIds[current.id] ? 'Flagged for Review' : 'Flag for Clinical Review'}
        </button>

        <button type="button" onClick={handleGenerateFHIR} className={styles.primaryActionBtn}>
          <FileCode2 size={16} /> Generate FHIR Bundle
        </button>
      </div>

      {/* Mapping Details Modal */}
      {showModal && (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label="Mapping Details">
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h3>Raw Mapping &amp; Provenance Metadata</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className={styles.modalClose}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>
            <pre className={`mono ${styles.modalPre}`}>{JSON.stringify(current, null, 2)}</pre>
          </div>
        </div>
      )}
    </div>
  );
}
