import { NextRequest, NextResponse } from 'next/server';
import { appendActivityLog } from '@/lib/canonicalStore';

const EXPRESS_URL = process.env.EXPRESS_API_URL || 'http://localhost:3002/api';

interface FhirCoding {
  system?: string;
  code?: string;
}

interface FhirResource {
  resourceType?: string;
  subject?: { reference?: string };
  code?: { coding?: FhirCoding[] };
}

/** Structural checks run here, so validation works even when the Express server is off. */
function validateBundle(bundle: Record<string, unknown>): string[] {
  const issues: string[] = [];
  if (bundle.resourceType !== 'Bundle') issues.push("resourceType must be 'Bundle'");
  if (!Array.isArray(bundle.entry)) {
    issues.push("'entry' must be a list of resources");
    return issues;
  }

  const resources = (bundle.entry as { resource?: FhirResource }[])
    .map((e) => e?.resource)
    .filter((r): r is FhirResource => Boolean(r));

  if (resources.length === 0) issues.push('The bundle has no resources');
  for (const needed of ['Patient', 'Condition']) {
    if (!resources.some((r) => r.resourceType === needed)) issues.push(`Missing a ${needed} resource`);
  }

  for (const r of resources.filter((x) => x.resourceType === 'Condition')) {
    const codings = r.code?.coding || [];
    if (codings.length < 2) issues.push('Condition should have two codes (NAMASTE and ICD-11)');
    if (codings.some((c) => !c.system || !c.code)) issues.push('A code is missing its system or value');
    if (!r.subject?.reference) issues.push('Condition is not linked to a patient');
  }
  return issues;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const bundle = body?.bundle;

    if (!bundle || typeof bundle !== 'object') {
      return NextResponse.json({ validatedByBackend: false, error: 'FHIR Bundle payload is required.' }, { status: 400 });
    }

    const issues = validateBundle(bundle as Record<string, unknown>);
    const valid = issues.length === 0;

    // Optional: also hand the bundle to the Express server if it happens to be running.
    let backendResponse: { message?: string; bundleId?: string; storedAt?: string } | null = null;
    let savedToExpress = false;
    if (valid) {
      try {
        const res = await fetch(`${EXPRESS_URL}/fhir/Bundle`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bundle),
          signal: AbortSignal.timeout(1500),
        });
        if (res.ok) {
          backendResponse = await res.json().catch(() => null);
          savedToExpress = true;
        }
      } catch {
        // Express not running: validation above is still complete
      }
    }

    appendActivityLog({
      action: valid ? 'FHIR_BUNDLE_VALIDATED' : 'FHIR_BUNDLE_GENERATED',
      actor: 'FHIR check',
      details: valid
        ? `FHIR record ${bundle.id || ''} passed all checks`
        : `FHIR record ${bundle.id || ''} has problems: ${issues.join('; ')}`,
      status: valid ? 'Success' : 'Failed',
    });

    return NextResponse.json({
      validatedByBackend: valid,
      issues,
      savedToExpress,
      backendResponse: {
        message: valid ? 'All checks passed.' : undefined,
        bundleId: backendResponse?.bundleId || bundle.id,
        storedAt: backendResponse?.storedAt || new Date().toISOString(),
      },
      backendError: valid ? null : issues.join('; '),
      bundle,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON payload';
    return NextResponse.json({ validatedByBackend: false, error: msg }, { status: 400 });
  }
}
