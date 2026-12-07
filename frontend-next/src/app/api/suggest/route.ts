import { NextRequest, NextResponse } from 'next/server';
import { getCanonicalCache, normalizeTerminology } from '@/lib/canonicalStore';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim();
  const mode = searchParams.get('mode') || 'auto';

  if (q.length < 2) {
    return NextResponse.json({ suggestions: [] });
  }

  const cache = getCanonicalCache();
  const norm = normalizeTerminology(q).toLowerCase();
  const suggestions: {
    label: string;
    code: string;
    source: 'NAMASTE' | 'ICD-11';
    systemOrModule: string;
    subtitle: string;
  }[] = [];

  for (const n of cache.namasteList) {
    if (suggestions.length >= 6) break;
    const codeLower = n.code.toLowerCase();
    const nameNorm = normalizeTerminology(n.name).toLowerCase();
    const origNorm = normalizeTerminology(n.original_term).toLowerCase();
    const engNorm = normalizeTerminology(n.english_name).toLowerCase();

    if (
      codeLower.includes(norm) ||
      nameNorm.includes(norm) ||
      origNorm.includes(norm) ||
      engNorm.includes(norm)
    ) {
      suggestions.push({
        label: n.name,
        code: n.code,
        source: 'NAMASTE',
        systemOrModule: n.system,
        subtitle: n.original_term || n.english_name,
      });
    }
  }

  if (mode === 'code' || suggestions.length < 8) {
    for (const icd of cache.icdList) {
      if (suggestions.length >= 8) break;
      const codeLower = icd.code.toLowerCase();
      const nameNorm = normalizeTerminology(icd.name).toLowerCase();
      const synNorm = icd.normalized_synonyms.toLowerCase();

      if (codeLower.includes(norm) || nameNorm.includes(norm) || synNorm.includes(norm)) {
        suggestions.push({
          label: icd.name,
          code: icd.code,
          source: 'ICD-11',
          systemOrModule: icd.classification,
          subtitle: icd.synonyms.slice(0, 70),
        });
      }
    }
  }

  return NextResponse.json({ suggestions });
}
