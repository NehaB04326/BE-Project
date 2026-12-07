import { NextRequest, NextResponse } from 'next/server';
import { appendActivityLog } from '@/lib/canonicalStore';

const EXPRESS_URL = process.env.EXPRESS_API_URL || 'http://localhost:3002/api';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!file || !(file instanceof Blob)) {
      return NextResponse.json({ error: 'CSV or XLSX file is required.' }, { status: 400 });
    }

    const forwardForm = new FormData();
    forwardForm.append('file', file, (file as File).name || 'upload.csv');

    const res = await fetch(`${EXPRESS_URL}/namaste/upload`, {
      method: 'POST',
      body: forwardForm,
      signal: AbortSignal.timeout(15000),
    });

    const data = await res.json().catch(() => ({}));
    appendActivityLog({
      action: 'CSV_UPLOAD',
      actor: 'Hospital Admin',
      details: res.ok
        ? `Ingested ${(file as File).name || 'registry file'} into Express/MySQL (${data.recordsProcessed ?? 0} new rows)`
        : `Failed ingesting ${(file as File).name || 'registry file'}: ${data.message || res.status}`,
      status: res.ok ? 'Success' : 'Failed',
    });

    return NextResponse.json(data, { status: res.status });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json(
      { error: `Failed to reach Express upload service (${EXPRESS_URL}/namaste/upload): ${msg}` },
      { status: 502 }
    );
  }
}
