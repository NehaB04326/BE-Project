import { NextRequest, NextResponse } from 'next/server';
import { appendActivityLog, readActivityLogs } from '@/lib/canonicalStore';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim().toLowerCase();
  const actionFilter = searchParams.get('action') || 'all';
  const statusFilter = searchParams.get('status') || 'all';
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const limit = Math.min(50, Math.max(5, parseInt(searchParams.get('limit') || '15', 10) || 15));

  let logs = readActivityLogs();

  if (actionFilter !== 'all') {
    logs = logs.filter((l) => l.action === actionFilter);
  }
  if (statusFilter !== 'all') {
    logs = logs.filter((l) => l.status === statusFilter);
  }
  if (q) {
    logs = logs.filter((l) =>
      `${l.action} ${l.actor} ${l.details} ${l.query || ''} ${l.namasteCode || ''} ${l.icdCode || ''}`
        .toLowerCase()
        .includes(q)
    );
  }

  const total = logs.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const items = logs.slice((safePage - 1) * limit, safePage * limit);

  return NextResponse.json({
    total,
    page: safePage,
    limit,
    totalPages,
    items,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const entry = appendActivityLog({
      action: body.action || 'CLINICAL_REVIEW_FLAG',
      actor: body.actor || 'Clinician Session',
      details: body.details || 'Flagged mapping for clinical review',
      query: body.query,
      namasteCode: body.namasteCode,
      icdCode: body.icdCode,
      confidence: body.confidence,
      status: body.status || 'Flagged',
    });
    return NextResponse.json({ entry }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to record log';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
