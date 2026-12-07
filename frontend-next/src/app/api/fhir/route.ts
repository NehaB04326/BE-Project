import { NextRequest, NextResponse } from 'next/server';
import { appendActivityLog } from '@/lib/canonicalStore';

const EXPRESS_URL = process.env.EXPRESS_API_URL || 'http://localhost:3002/api';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const bundle = body?.bundle;

    if (!bundle) {
      return NextResponse.json(
        { validatedByBackend: false, error: 'FHIR Bundle payload is required.' },
        { status: 400 }
      );
    }

    let backendResponse: { message?: string; bundleId?: string; storedAt?: string } | null = null;
    let validatedByBackend = false;
    let backendStatus = 0;
    let backendError: string | null = null;

    try {
      const res = await fetch(`${EXPRESS_URL}/fhir/Bundle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bundle),
        signal: AbortSignal.timeout(4000),
      });

      backendStatus = res.status;
      backendResponse = await res.json().catch(() => null);
      if (res.ok) {
        validatedByBackend = true;
      } else {
        backendError = backendResponse?.message || `Express backend returned HTTP ${res.status}`;
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Connection failed';
      backendError = `Express backend (${EXPRESS_URL}/fhir/Bundle) unreachable: ${msg}`;
    }

    appendActivityLog({
      action: validatedByBackend ? 'FHIR_BUNDLE_VALIDATED' : 'FHIR_BUNDLE_GENERATED',
      actor: 'FHIR Interoperability Module',
      details: validatedByBackend
        ? `Validated FHIR R4 Bundle (${backendResponse?.bundleId || bundle.id || 'N/A'}) via Express backend`
        : `Generated FHIR R4 Bundle locally; backend validation failed (${backendError})`,
      status: validatedByBackend ? 'Success' : 'Failed',
    });

    return NextResponse.json({
      validatedByBackend,
      backendStatus,
      backendResponse,
      backendError,
      bundle,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON payload';
    return NextResponse.json(
      { validatedByBackend: false, error: msg },
      { status: 400 }
    );
  }
}
