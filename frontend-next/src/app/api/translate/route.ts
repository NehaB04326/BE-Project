import { NextRequest, NextResponse } from 'next/server';
import { executeTranslation } from '@/lib/backendClient';
import { appendActivityLog } from '@/lib/canonicalStore';
import type { SearchMode } from '@/types/healthcode';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';
  const mode = (searchParams.get('mode') || 'auto') as SearchMode;

  if (!q.trim()) {
    return NextResponse.json({ success: false, error: 'Query parameter "q" is required.' }, { status: 400 });
  }

  try {
    const response = await executeTranslation(q, mode);
    const top = response.results[0];

    appendActivityLog({
      action: mode === 'voice' ? 'VOICE_QUERY' : top?.confidence.routingPath === 'fast-path-exact' ? 'EXACT_CODE_LOOKUP' : 'TRANSLATE_CODE',
      actor: 'Clinician Session',
      details: top
        ? `Searched "${q.trim()}": ${top.namaste.code} (${top.namaste.system}) matched ICD-11 ${top.icd11.code}, ${top.confidence.level.toLowerCase()} confidence`
        : `No matching terminology found for "${q.trim()}"`,
      query: q.trim(),
      namasteCode: top?.namaste.code,
      icdCode: top?.icd11.code,
      confidence: top?.confidence.level,
      status: top ? (top.flaggedForReview ? 'Flagged' : 'Success') : 'Failed',
    });

    return NextResponse.json(response);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Translation failed';
    return NextResponse.json(
      { success: false, error: msg },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const q = String(body?.q || '');
    const mode = (body?.mode || 'auto') as SearchMode;
    const skipLog = Boolean(body?.skipLog);

    if (!q.trim()) {
      return NextResponse.json({ success: false, error: 'Query "q" is required.' }, { status: 400 });
    }

    const response = await executeTranslation(q, mode);
    if (!skipLog) {
      const top = response.results[0];
      appendActivityLog({
        action: mode === 'voice' ? 'VOICE_QUERY' : 'TRANSLATE_CODE',
        actor: 'Clinician Session',
        details: top
          ? `Searched "${q.trim()}": ${top.namaste.code} matched ICD-11 ${top.icd11.code}, ${top.confidence.level.toLowerCase()} confidence`
          : `No mapping found for "${q.trim()}"`,
        query: q.trim(),
        namasteCode: top?.namaste.code,
        icdCode: top?.icd11.code,
        confidence: top?.confidence.level,
        status: top ? (top.flaggedForReview ? 'Flagged' : 'Success') : 'Failed',
      });
    }

    return NextResponse.json(response);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Translation failed';
    return NextResponse.json(
      { success: false, error: msg },
      { status: 500 }
    );
  }
}
