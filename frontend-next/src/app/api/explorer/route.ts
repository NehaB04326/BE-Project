import { NextRequest, NextResponse } from 'next/server';
import { getCanonicalCache, normalizeTerminology } from '@/lib/canonicalStore';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const dataset = searchParams.get('dataset') === 'icd11' ? 'icd11' : 'namaste';
  const q = (searchParams.get('q') || '').trim();
  const systemFilter = searchParams.get('system') || 'all';
  const moduleFilter = searchParams.get('module') || 'all';
  const sortBy = searchParams.get('sort') === 'name' ? 'name' : 'code';
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const limit = Math.min(50, Math.max(5, parseInt(searchParams.get('limit') || '20', 10) || 20));

  const cache = getCanonicalCache();
  const normQ = normalizeTerminology(q).toLowerCase();

  if (dataset === 'namaste') {
    let filtered = cache.namasteList;

    if (systemFilter !== 'all') {
      filtered = filtered.filter((r) => r.system.toLowerCase() === systemFilter.toLowerCase());
    }

    if (normQ) {
      filtered = filtered.filter((r) => {
        const hay = normalizeTerminology(
          `${r.code} ${r.name} ${r.original_term} ${r.english_name} ${r.vernacular} ${r.synonyms.join(' ')} ${r.definition}`
        ).toLowerCase();
        return hay.includes(normQ);
      });
    }

    const sorted = [...filtered].sort((a, b) =>
      sortBy === 'name' ? a.name.localeCompare(b.name) : a.code.localeCompare(b.code)
    );

    const total = sorted.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const items = sorted.slice((safePage - 1) * limit, safePage * limit);

    return NextResponse.json({
      dataset: 'namaste',
      total,
      page: safePage,
      limit,
      totalPages,
      systemCounts: cache.systemCounts,
      items,
    });
  } else {
    let filtered = cache.icdList;

    if (moduleFilter !== 'all') {
      filtered = filtered.filter((r) => r.classification === moduleFilter);
    }

    if (normQ) {
      filtered = filtered.filter((r) => {
        const hay = normalizeTerminology(
          `${r.code} ${r.name} ${r.synonyms} ${r.normalized_synonyms} ${r.problem}`
        ).toLowerCase();
        return hay.includes(normQ);
      });
    }

    const sorted = [...filtered].sort((a, b) =>
      sortBy === 'name' ? a.name.localeCompare(b.name) : a.code.localeCompare(b.code)
    );

    const total = sorted.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const items = sorted.slice((safePage - 1) * limit, safePage * limit).map((item) => ({
      ...item,
      parentCategory: cache.icdParentMap.get(item.code.toUpperCase()) || null,
    }));

    return NextResponse.json({
      dataset: 'icd11',
      total,
      page: safePage,
      limit,
      totalPages,
      classificationCounts: cache.classificationCounts,
      items,
    });
  }
}
