'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Code2,
  FileCode2,
  Send,
  User,
} from 'lucide-react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { FHIRJsonViewer } from '@/components/FHIRJsonViewer';
import { useToast } from '@/components/ToastProvider';
import styles from './fhir.module.css';

const SAMPLE_BUNDLE = {
  resourceType: 'Bundle',
  id: 'bundle-hcb-sample-001',
  type: 'collection',
  meta: {
    lastUpdated: '2026-12-07T10:00:00.000Z',
    source: 'HealthCodeBridge-FHIR-Generator',
  },
  entry: [
    {
      fullUrl: 'urn:uuid:patient-001',
      resource: {
        resourceType: 'Patient',
        id: 'patient-001',
        name: [{ family: 'Sharma', given: ['Aarav'] }],
        gender: 'male',
        birthDate: '1988-05-14',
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
              code: 'SR11 (AAA-1)',
              display: 'Accumulation of Vata pattern (TM2)',
              userSelected: true,
            },
            {
              system: 'http://id.who.int/icd/release/11/mms',
              code: 'SP11',
              display: 'Rheumatism disorder (TM2)',
              extension: [
                {
                  url: 'http://healthcodebridge.org/fhir/StructureDefinition/mapping-confidence',
                  valueDecimal: 0.94,
                },
                {
                  url: 'http://healthcodebridge.org/fhir/StructureDefinition/icd-module',
                  valueString: 'TM2',
                },
              ],
            },
          ],
          text: 'Accumulation of Vata pattern / Rheumatism disorder',
        },
      },
    },
  ],
};

interface FhirCodingItem {
  code?: string;
  system?: string;
  display?: string;
}

interface FhirBundleEntry {
  resource?: {
    resourceType?: string;
    id?: string;
    gender?: string;
    identifier?: Array<{ value?: string }>;
    subject?: { reference?: string };
    code?: { coding?: FhirCodingItem[] };
  };
}

interface FhirBundleDoc {
  id?: string;
  type?: string;
  entry?: FhirBundleEntry[];
}

export default function FHIRBundlePage() {
  const [bundleText, setBundleText] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const pending = sessionStorage.getItem('hcb_pending_fhir_bundle');
        if (pending) {
          sessionStorage.removeItem('hcb_pending_fhir_bundle');
          return pending;
        }
      } catch {
        // ignore
      }
    }
    return JSON.stringify(SAMPLE_BUNDLE, null, 2);
  });
  const [editMode, setEditMode] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [validationState, setValidationState] = useState<{
    checked: boolean;
    validatedByBackend: boolean;
    message: string;
    bundleId?: string;
    storedAt?: string;
  } | null>(null);
  const { showToast } = useToast();

  const parsedInspect = useMemo(() => {
    try {
      const obj = JSON.parse(bundleText) as FhirBundleDoc;
      const entries: FhirBundleEntry[] = Array.isArray(obj?.entry) ? obj.entry : [];
      const patients = entries.filter((e) => e?.resource?.resourceType === 'Patient');
      const conditions = entries.filter((e) => e?.resource?.resourceType === 'Condition');
      return { validJson: true, obj, patients, conditions, error: null };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON';
      return { validJson: false, obj: null, patients: [], conditions: [], error: msg };
    }
  }, [bundleText]);

  const handleValidateAndSubmit = async () => {
    if (!parsedInspect.validJson || !parsedInspect.obj) {
      showToast({
        title: 'Invalid JSON Syntax',
        description: parsedInspect.error || 'Fix JSON syntax errors before validating.',
        variant: 'error',
      });
      return;
    }

    setIsValidating(true);
    try {
      const res = await fetch('/api/fhir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bundle: parsedInspect.obj }),
      });
      const json = await res.json();

      if (json.validatedByBackend) {
        setValidationState({
          checked: true,
          validatedByBackend: true,
          message: json.backendResponse?.message || 'Validated & stored by Express FHIR endpoint.',
          bundleId: json.backendResponse?.bundleId,
          storedAt: json.backendResponse?.storedAt,
        });
        showToast({
          title: 'FHIR Bundle Validated',
          description: `Backend confirmed Bundle ID ${json.backendResponse?.bundleId}`,
          variant: 'success',
        });
      } else {
        setValidationState({
          checked: true,
          validatedByBackend: false,
          message:
            json.backendError ||
            json.error ||
            'Backend validation failed. Bundle has NOT been verified by the server.',
        });
        showToast({
          title: 'Backend Validation Failed',
          description: json.backendError || 'Express FHIR endpoint could not validate this bundle.',
          variant: 'error',
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to reach validation endpoint.';
      setValidationState({
        checked: true,
        validatedByBackend: false,
        message: msg,
      });
      showToast({
        title: 'Validation Request Failed',
        description: msg,
        variant: 'error',
      });
    } finally {
      setIsValidating(false);
    }
  };

  return (
    <DashboardLayout
      title="HL7 FHIR R4 Bundle Interoperability"
      subtitle="Dual-coded Patient and Condition resource builder, inspector, and backend validator"
    >
      <div className={styles.toolbarCard}>
        <div className={styles.toolLeft}>
          <button
            type="button"
            onClick={() => {
              setBundleText(JSON.stringify(SAMPLE_BUNDLE, null, 2));
              setValidationState(null);
            }}
            className={styles.secondaryBtn}
          >
            <FileCode2 size={15} /> Load Dual-Coded Sample
          </button>

          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className={styles.secondaryBtn}
          >
            <Code2 size={15} /> {editMode ? 'View Syntax-Highlighted JSON' : 'Edit Raw JSON'}
          </button>
        </div>

        <button
          type="button"
          onClick={handleValidateAndSubmit}
          disabled={isValidating || !parsedInspect.validJson}
          className={styles.primaryBtn}
        >
          <Send size={15} />
          <span>{isValidating ? 'Validating via Backend...' : 'Validate & Submit to Express Backend'}</span>
        </button>
      </div>

      {/* Honest Validation Status Banner */}
      {validationState && (
        <div
          className={`${styles.statusBanner} ${
            validationState.validatedByBackend ? styles.bannerSuccess : styles.bannerError
          }`}
          role="status"
        >
          {validationState.validatedByBackend ? (
            <CheckCircle2 size={18} />
          ) : (
            <AlertCircle size={18} />
          )}
          <div className={styles.bannerBody}>
            <strong>
              {validationState.validatedByBackend
                ? 'Validated by Express Backend (/api/fhir/Bundle)'
                : 'Not Validated by Backend'}
            </strong>
            <p>{validationState.message}</p>
            {validationState.bundleId && (
              <span className="mono" style={{ fontSize: 12 }}>
                Bundle ID: {validationState.bundleId} · Stored At: {validationState.storedAt}
              </span>
            )}
          </div>
        </div>
      )}

      {!parsedInspect.validJson && (
        <div className={`${styles.statusBanner} ${styles.bannerError}`}>
          <AlertCircle size={18} />
          <div>
            <strong>Invalid JSON Syntax:</strong> {parsedInspect.error}
          </div>
        </div>
      )}

      <div className={styles.grid}>
        {/* Left: Resource Inspector & Relationships */}
        <div className={styles.inspectorCol}>
          <div className={styles.card}>
            <h3>Resource Summary &amp; Relationships</h3>
            {parsedInspect.validJson ? (
              <div className={styles.resList}>
                <div className={styles.relBox}>
                  <span className={styles.relPill}>
                    Bundle ({parsedInspect.obj?.type || 'collection'})
                  </span>
                  <ArrowRight size={14} />
                  <span className={styles.relPill}>
                    {parsedInspect.patients.length} Patient
                  </span>
                  <ArrowRight size={14} />
                  <span className={styles.relPill}>
                    {parsedInspect.conditions.length} Condition (Dual-Coded)
                  </span>
                </div>

                {parsedInspect.patients.map((p, idx: number) => (
                  <div key={idx} className={styles.resItem}>
                    <div className={styles.resHead}>
                      <User size={15} />
                      <strong>Patient Resource</strong>
                      <span className="mono">{p.resource?.id || 'N/A'}</span>
                    </div>
                    <p className={styles.resMeta}>
                      Gender: {p.resource?.gender || 'Unspecified'} · Identifier:{' '}
                      {p.resource?.identifier?.[0]?.value || p.resource?.id || 'N/A'}
                    </p>
                  </div>
                ))}

                {parsedInspect.conditions.map((c, idx: number) => {
                  const codings = c.resource?.code?.coding || [];
                  return (
                    <div key={idx} className={styles.resItem}>
                      <div className={styles.resHead}>
                        <FileCode2 size={15} />
                        <strong>Condition Resource</strong>
                        <span className="mono">{c.resource?.id || 'N/A'}</span>
                      </div>
                      <p className={styles.resMeta}>
                        Subject Reference: <span className="mono">{c.resource?.subject?.reference || 'None'}</span>
                      </p>
                      <div className={styles.codingList}>
                        {codings.map((cd, ci: number) => (
                          <div key={ci} className={styles.codingCard}>
                            <div className={styles.codingTop}>
                              <span className="mono" style={{ fontWeight: 700 }}>
                                {cd.code}
                              </span>
                              <span className={styles.sysUrl}>{cd.system}</span>
                            </div>
                            <div className={styles.codingDisp}>{cd.display}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className={styles.muted}>Fix JSON syntax to inspect resources.</p>
            )}
          </div>
        </div>

        {/* Right: JSON Editor or Syntax Viewer */}
        <div className={styles.viewerCol}>
          {editMode ? (
            <textarea
              value={bundleText}
              onChange={(e) => {
                setBundleText(e.target.value);
                setValidationState(null);
              }}
              className={`mono ${styles.jsonTextarea}`}
              aria-label="Raw FHIR Bundle JSON Editor"
            />
          ) : (
            <FHIRJsonViewer
              jsonString={bundleText}
              bundleId={parsedInspect.obj?.id || 'healthcode-bundle'}
            />
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
