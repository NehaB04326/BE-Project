import { NextResponse } from 'next/server';
import { checkBackendHealth } from '@/lib/backendClient';
import { getCanonicalCache, readActivityLogs } from '@/lib/canonicalStore';
import type { DashboardMetrics } from '@/types/healthcode';

export async function GET() {
  const cache = getCanonicalCache();
  const logs = readActivityLogs();
  const health = await checkBackendHealth();

  let highCount = 0;
  let medCount = 0;
  let lowCount = 0;
  let successfulMappings = 0;
  let pendingReviews = 0;

  for (const log of logs) {
    if (log.status === 'Success' && (log.action === 'TRANSLATE_CODE' || log.action === 'EXACT_CODE_LOOKUP' || log.action === 'VOICE_QUERY')) {
      successfulMappings += 1;
    }
    if (log.status === 'Flagged' || log.action === 'CLINICAL_REVIEW_FLAG') {
      pendingReviews += 1;
    }
    if (log.confidence === 'High') highCount += 1;
    else if (log.confidence === 'Medium') medCount += 1;
    else if (log.confidence === 'Low') lowCount += 1;
  }

  const metrics: DashboardMetrics = {
    totalNamasteCodes: cache.namasteList.length || 4442,
    totalIcd11Codes: cache.icdList.length || 648,
    systemBreakdown: cache.systemCounts,
    classificationDistribution: [
      { name: 'Traditional medicine', value: cache.classificationCounts.TM2 },
      { name: 'General medicine', value: cache.classificationCounts.MMS },
    ],
    confidenceDistribution: [
      { level: 'High', count: highCount },
      { level: 'Medium', count: medCount },
      { level: 'Low', count: lowCount },
    ],
    totalSuccessfulMappings: successfulMappings,
    totalPendingReviews: pendingReviews,
    recentLogs: logs.slice(0, 8),
    backendHealth: {
      express: health.expressOk,
      fastapi: health.fastapiOk,
      namasteIndexed: health.fastapiData?.namaste_records || cache.namasteList.length,
      icd11Indexed: health.fastapiData?.icd11_records || cache.icdList.length,
      embeddingDimensions: health.fastapiData?.embedding_dimensions || 384,
    },
  };

  return NextResponse.json(metrics);
}
