import { NextRequest, NextResponse } from 'next/server';
import { appendActivityLog, readConsents, saveConsents } from '@/lib/canonicalStore';
import type { PatientConsentRecord } from '@/types/healthcode';

export async function GET() {
  const consents = readConsents();
  return NextResponse.json({ consents });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const patientId = String(body?.patientId || '').trim();
    const patientAlias = String(body?.patientAlias || `Patient (${patientId})`).trim();
    const purpose = String(body?.purpose || 'AYUSH Dual-Coding & Clinical Interoperability').trim();
    const permissions = {
      generalProcessing: Boolean(body?.permissions?.generalProcessing),
      aiAssistedMapping: Boolean(body?.permissions?.aiAssistedMapping),
      providerSharing: Boolean(body?.permissions?.providerSharing),
      anonymizedResearch: Boolean(body?.permissions?.anonymizedResearch),
    };

    if (!patientId) {
      return NextResponse.json({ error: 'Patient ID is required.' }, { status: 400 });
    }
    if (!permissions.generalProcessing) {
      return NextResponse.json(
        { error: 'General healthcare data processing consent is required.' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const consents = readConsents();
    const existingIdx = consents.findIndex((c) => c.patientId.toLowerCase() === patientId.toLowerCase());

    if (existingIdx >= 0) {
      const updatedRecord: PatientConsentRecord = {
        ...consents[existingIdx],
        patientAlias,
        purpose,
        status: 'Active',
        updatedAt: now,
        permissions,
        isDemoSeed: false,
        history: [
          {
            timestamp: now,
            event: `Updated consent permissions (${purpose})`,
            actor: 'Clinician / Patient Portal',
          },
          ...consents[existingIdx].history,
        ],
      };
      consents[existingIdx] = updatedRecord;
      saveConsents(consents);

      appendActivityLog({
        action: 'CONSENT_UPDATED',
        actor: 'Consent Manager',
        details: `Updated consent permissions for ${patientId}`,
        status: 'Success',
      });

      return NextResponse.json({ consent: updatedRecord });
    }

    const newRecord: PatientConsentRecord = {
      id: `consent-${Date.now()}`,
      patientId,
      patientAlias,
      status: 'Active',
      consentDate: now,
      updatedAt: now,
      purpose,
      permissions,
      history: [
        {
          timestamp: now,
          event: `Consent granted for ${purpose}`,
          actor: 'Clinician / Patient Portal',
        },
      ],
      isDemoSeed: false,
    };

    saveConsents([newRecord, ...consents]);

    appendActivityLog({
      action: 'CONSENT_UPDATED',
      actor: 'Consent Manager',
      details: `Recorded new patient consent for ${patientId}`,
      status: 'Success',
    });

    return NextResponse.json({ consent: newRecord }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to save consent';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body?.id || '');
    const action = String(body?.action || 'revoke');

    const consents = readConsents();
    const idx = consents.findIndex((c) => c.id === id);
    if (idx < 0) {
      return NextResponse.json({ error: 'Consent record not found.' }, { status: 404 });
    }

    const now = new Date().toISOString();
    const target = consents[idx];

    if (action === 'revoke') {
      consents[idx] = {
        ...target,
        status: 'Revoked',
        updatedAt: now,
        isDemoSeed: false,
        permissions: {
          generalProcessing: false,
          aiAssistedMapping: false,
          providerSharing: false,
          anonymizedResearch: false,
        },
        history: [
          {
            timestamp: now,
            event: 'Consent revoked by authorized request',
            actor: 'Privacy Officer / Patient',
          },
          ...target.history,
        ],
      };

      saveConsents(consents);

      appendActivityLog({
        action: 'CONSENT_REVOKED',
        actor: 'Consent Manager',
        details: `Revoked patient consent for ${target.patientId}`,
        status: 'Flagged',
      });
    }

    return NextResponse.json({ consent: consents[idx] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to update consent';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
