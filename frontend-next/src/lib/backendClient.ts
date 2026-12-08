import {
  cleanQueryDisplay,
  classifyICDRecord,
  getCanonicalCache,
  normalizeTerminology,
  parseVoiceCommandIntent,
} from './canonicalStore';
import type {
  AgenticInsight,
  ConfidenceLevel,
  ICD11Record,
  MappingResult,
  NamasteRecord,
  SearchMode,
  TranslateApiResponse,
} from '@/types/healthcode';

const EXPRESS_URL = process.env.EXPRESS_API_URL || 'http://localhost:3002/api';
const FASTAPI_URL = process.env.FASTAPI_API_URL || 'http://127.0.0.1:8004';

export function getConfidenceLevel(score: number): ConfidenceLevel {
  if (score >= 0.75) return 'High';
  if (score >= 0.45) return 'Medium';
  return 'Low';
}

interface FastApiHealthPayload {
  status?: string;
  namaste_records?: number;
  icd11_records?: number;
  embedding_dimensions?: number;
}

interface RawSearchApiItem {
  NAMASTE_code?: string;
  NAMASTE_text?: string;
  closest_ICD11_code?: string;
  closest_ICD11_name?: string;
  closest_ICD11_synonyms?: string;
  similarity_score?: number;
}

interface RawAgenticPair {
  namaste_code: string;
  namaste_name: string;
  namaste_system: string;
  icd11_code: string;
  icd11_name: string;
  icd11_synonyms?: string;
}

interface RawAgenticResponse {
  system_detected?: string;
  english_query?: string;
  extracted_symptoms?: string[];
  expanded_queries?: string[];
  retry_count?: number;
  confidence_tier?: string;
  linearization_type?: string;
  validation_passed?: boolean;
  clinical_justification?: string;
  judge_verdicts?: AgenticInsight['judgeVerdicts'];
  candidate_pairs?: RawAgenticPair[];
  selected_mapping?: RawAgenticPair | null;
  audit_trail?: AgenticInsight['auditTrail'];
  fhir_bundle?: Record<string, unknown> | null;
  fhir_issues?: string[];
  llm_used?: boolean;
  no_match?: boolean;
  no_match_reason?: string;
}

// The LLM judge needs several seconds on a laptop, so allow a generous timeout.
const AGENTIC_TIMEOUT_MS = 90000;

async function runAgenticPipeline(query: string): Promise<RawAgenticResponse | null> {
  try {
    const res = await fetch(`${FASTAPI_URL}/agentic/convert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(AGENTIC_TIMEOUT_MS),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = (await res.json()) as RawAgenticResponse;
    return json?.selected_mapping || json?.no_match ? json : null;
  } catch {
    return null; // agents/Ollama unavailable -> caller falls back to plain semantic search
  }
}

async function getAgenticModelName(): Promise<string> {
  try {
    const res = await fetch(`${FASTAPI_URL}/agentic/status`, { signal: AbortSignal.timeout(2000), cache: 'no-store' });
    const json = await res.json();
    return String(json?.model || 'llama3.2:3b');
  } catch {
    return 'llama3.2:3b';
  }
}

export async function checkBackendHealth() {
  const [expressRes, fastapiRes] = await Promise.allSettled([
    fetch(`${EXPRESS_URL}/health`, { signal: AbortSignal.timeout(2000), cache: 'no-store' }),
    fetch(`${FASTAPI_URL}/health`, { signal: AbortSignal.timeout(2000), cache: 'no-store' }),
  ]);

  let expressOk = false;
  let fastapiOk = false;
  let fastapiData: FastApiHealthPayload | null = null;

  if (expressRes.status === 'fulfilled' && expressRes.value.ok) {
    expressOk = true;
  }
  if (fastapiRes.status === 'fulfilled' && fastapiRes.value.ok) {
    fastapiOk = true;
    fastapiData = await fastapiRes.value.json().catch(() => null);
  }

  return { expressOk, fastapiOk, fastapiData };
}

function buildMappingResult(params: {
  rawQuery: string;
  normalizedQuery: string;
  intentLabel: string;
  inputType: MappingResult['input']['inputType'];
  namaste?: NamasteRecord | null;
  fallbackNamasteCode?: string;
  fallbackNamasteName?: string;
  icd?: ICD11Record | null;
  fallbackIcdCode?: string;
  fallbackIcdName?: string;
  fallbackIcdSynonyms?: string;
  score: number;
  routingPath: MappingResult['confidence']['routingPath'];
  backendSource: MappingResult['confidence']['backendSource'];
  parentCategory: string | null;
}): MappingResult {
  const {
    rawQuery,
    normalizedQuery,
    intentLabel,
    inputType,
    namaste,
    fallbackNamasteCode,
    fallbackNamasteName,
    icd,
    fallbackIcdCode,
    fallbackIcdName,
    fallbackIcdSynonyms,
    score,
    routingPath,
    backendSource,
    parentCategory,
  } = params;

  const namCode = namaste?.code || fallbackNamasteCode || 'N/A';
  const namName = namaste?.name || fallbackNamasteName || 'Unspecified NAMASTE Entry';
  const namSystem = namaste?.system || 'Unknown';
  const namDefinition =
    namaste?.definition ||
    namaste?.english_name ||
    'No extended narrative definition is recorded in the canonical NAMASTE registry for this code.';
  const namSynonyms = namaste?.synonyms || [];

  const icdCode = icd?.code || fallbackIcdCode || 'N/A';
  const icdTitle = icd?.name || fallbackIcdName || 'Unspecified ICD-11 Entity';
  const icdClass = icd?.classification || classifyICDRecord(icdTitle, icdCode);
  const icdSynStr = icd?.synonyms || fallbackIcdSynonyms || '';
  const icdSynArr = icdSynStr
    ? icdSynStr
        .split(/\s*\([a-z0-9]+\)\s*|[,;]+/i)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const level = getConfidenceLevel(score);
  const pct = Math.round(score * 1000) / 10;

  const officialIcdDesc = icd?.problem
    ? `ICD-11 Reference Note: ${icd.problem}`
    : icdSynArr.length > 0
    ? `Official WHO ICD-11 ${icdClass} index synonyms associated with ${icdCode}: ${icdSynArr.slice(0, 6).join(', ')}.`
    : `Official WHO ICD-11 ${icdClass} entity titled "${icdTitle}" (${icdCode}).`;

  const whatIsIt =
    namaste?.definition && namaste.definition !== namName
      ? `${namName}: ${namaste.definition}`
      : namaste?.english_name && namaste.english_name !== namName
      ? `${namName} — officially described in the ${namSystem} registry as "${namaste.english_name}".`
      : `Official registry concept "${namName}" (${namCode}) indexed under ${namSystem} and paired with WHO ICD-11 ${icdClass} entity "${icdTitle}" (${icdCode}).`;

  const traditionalPerspective =
    namaste?.vernacular || namaste?.original_term
      ? `In the ${namSystem} tradition, this condition is documented as "${namaste.original_term || namName}"${
          namaste.vernacular ? ` (Vernacular script: ${namaste.vernacular})` : ''
        }. ${namaste.definition ? `Registry clinical note: ${namaste.definition}` : ''}`
      : `Classified within the ${namSystem} morbidity registry under code ${namCode}.`;

  const signs: string[] = [];
  if (namaste?.definition) {
    // Extract factual clinical clauses from official definition without inventing symptoms
    const clauses = namaste.definition
      .split(/[.;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 4);
    signs.push(...clauses.slice(0, 4));
  }
  if (signs.length === 0 && namaste?.english_name) {
    signs.push(`Official clinical descriptor: ${namaste.english_name}`);
  }
  if (signs.length === 0) {
    signs.push('Refer to official NAMASTE morbidity registry definition for clinical criteria.');
  }

  const combinedTerms = Array.from(new Set([...namSynonyms, ...icdSynArr])).slice(0, 10);

  const namasteVsIcdDifference =
    `NAMASTE (${namCode}) captures the ${namSystem}-specific diagnostic pattern, etiology, and vernacular terminology` +
    `${namaste?.vernacular ? ` (${namaste.vernacular})` : ''}, whereas WHO ICD-11 ${icdClass} (${icdCode}: ${icdTitle}) provides ` +
    `${
      icdClass === 'TM2'
        ? 'a standardized international Traditional Medicine (Chapter 26) category linking across Ayurveda, Siddha, and Unani.'
        : 'a conventional biomedical classification (MMS) used by hospitals and health insurers.'
    }`;

  const mappingExplanation =
    routingPath === 'fast-path-exact'
      ? `Resolved via exact code lookup (${namCode}) without query embedding overhead, paired with closest ICD-11 ${icdClass} entity ${icdCode} at ${pct}% vector similarity.`
      : routingPath === 'icd-reverse-lookup'
      ? `Matched directly from ICD-11 code ${icdCode} and cross-walked to the nearest NAMASTE morbidity concept ${namCode} (${pct}% lexical/semantic alignment).`
      : `Matched via normalized query "${normalizedQuery}" using 384-dimensional MiniLM vector cosine similarity (${pct}%) across 4,442 NAMASTE and 648 ICD-11 entries.`;

  const clinicalConsiderations =
    level === 'High'
      ? 'High terminology alignment. Clinician should still confirm clinical context, severity, and comorbidities before finalizing patient EHR documentation.'
      : level === 'Medium'
      ? 'Moderate terminology similarity. Review associated synonyms and traditional system notes to verify that the ICD-11 target matches the patient presentation.'
      : 'Low confidence alignment. Do not commit automatically; flag for clinical terminology review or refine query with specific disease codes or symptoms.';

  const sources = [
    `Ministry of AYUSH NAMASTE Canonical Dataset (${namSystem} Registry, Code: ${namCode})`,
    `WHO ICD-11 ${icdClass} Curated Corpus (Code: ${icdCode})`,
    backendSource === 'fastapi-semantic'
      ? 'HealthCode Bridge FastAPI Semantic Service (all-MiniLM-L6-v2)'
      : backendSource === 'express-gateway'
      ? 'HealthCode Bridge Node/Express Gateway'
      : 'Local Canonical Verified Dataset Index',
  ];

  return {
    id: `${namCode}__${icdCode}__${Math.random().toString(36).slice(2, 7)}`,
    input: {
      rawQuery,
      normalizedQuery,
      detectedIntent: intentLabel,
      inputType,
      recognizedTerminology: namName !== 'Unspecified NAMASTE Entry' ? namName : icdTitle,
    },
    namaste: {
      code: namCode,
      officialName: namName,
      originalTerm: namaste?.original_term || namName,
      vernacular: namaste?.vernacular || '',
      englishName: namaste?.english_name || namName,
      system: namSystem,
      description: namDefinition,
      synonyms: namSynonyms,
    },
    icd11: {
      code: icdCode,
      title: icdTitle,
      classification: icdClass,
      parentCategory,
      officialDescription: officialIcdDesc,
      synonyms: icdSynArr,
      problemNote: icd?.problem || undefined,
    },
    confidence: {
      score,
      percentage: pct,
      level,
      routingPath,
      backendSource,
      explanation:
        'Confidence indicates the similarity of the suggested terminology and does not represent a confirmed clinical diagnosis.',
    },
    clinicalDescription: {
      whatIsIt,
      traditionalPerspective,
      associatedSigns: signs,
      relevantTerminology: combinedTerms,
      namasteVsIcdDifference,
      mappingExplanation,
      clinicalConsiderations,
      sources,
      isOfficialData: Boolean(namaste || icd),
    },
    flaggedForReview: level === 'Low',
  };
}

export async function executeTranslation(rawInput: string, mode: SearchMode = 'auto'): Promise<TranslateApiResponse> {
  const start = Date.now();
  const cache = getCanonicalCache();

  let effectiveQuery = cleanQueryDisplay(rawInput);
  let intentLabel = 'Direct Clinical Lookup';

  if (mode === 'voice') {
    const parsed = parseVoiceCommandIntent(effectiveQuery);
    effectiveQuery = parsed.extractedQuery;
    intentLabel = parsed.intentLabel;
  }

  const normalizedQuery = normalizeTerminology(effectiveQuery);
  const queryUpper = effectiveQuery.toUpperCase();
  const normLower = normalizedQuery.toLowerCase();

  // Detect input type
  const exactNamaste = cache.namasteByCode.get(queryUpper);
  const exactIcd = cache.icdByCode.get(queryUpper);

  const inputType: MappingResult['input']['inputType'] =
    mode === 'voice'
      ? 'Voice Query'
      : exactNamaste
      ? 'NAMASTE Code'
      : exactIcd
      ? 'ICD-11 Code'
      : 'Disease Name / Symptom';

  const health = await checkBackendHealth();
  const results: MappingResult[] = [];
  let sourceUsed = 'Local Canonical Verified Index';
  let agentic: AgenticInsight | null = null;
  let noMatchReason: string | null = null;

  // Case 1: Reverse lookup when user enters an exact ICD-11 code (e.g., SK00, SP11)
  if (exactIcd && !exactNamaste) {
    // Try FastAPI using the ICD-11 disease name/synonyms to find best NAMASTE equivalents
    const searchPhrase = `${exactIcd.name} ${exactIcd.normalized_synonyms}`.trim();
    if (health.fastapiOk) {
      try {
        const res = await fetch(`${FASTAPI_URL}/search?q=${encodeURIComponent(searchPhrase)}`, {
          signal: AbortSignal.timeout(5000),
          cache: 'no-store',
        });
        if (res.ok) {
          const fastapiItems = (await res.json()) as RawSearchApiItem[];
          sourceUsed = 'FastAPI Semantic Engine + Canonical ICD-11 Reverse Lookup';
          for (const item of fastapiItems.slice(0, 5)) {
            const namMatch =
              cache.namasteByCode.get(String(item.NAMASTE_code || '').toUpperCase()) ||
              cache.namasteList.find((n) => n.name === item.NAMASTE_text) ||
              null;
            results.push(
              buildMappingResult({
                rawQuery: rawInput,
                normalizedQuery,
                intentLabel,
                inputType,
                namaste: namMatch,
                fallbackNamasteCode: item.NAMASTE_code,
                fallbackNamasteName: item.NAMASTE_text,
                icd: exactIcd,
                score: typeof item.similarity_score === 'number' ? item.similarity_score : 0.85,
                routingPath: 'icd-reverse-lookup',
                backendSource: 'fastapi-semantic',
                parentCategory: cache.icdParentMap.get(exactIcd.code.toUpperCase()) || null,
              })
            );
          }
        }
      } catch {
        // fallback below
      }
    }

    if (results.length === 0) {
      // Lexical reverse match across canonical NAMASTE list
      const icdTokens = normalizeTerminology(`${exactIcd.name} ${exactIcd.normalized_synonyms}`)
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length > 3 && !['disorder', 'pattern', 'tm2'].includes(t));

      const scored = cache.namasteList
        .map((n) => {
          const hay = normalizeTerminology(`${n.name} ${n.english_name} ${n.synonyms.join(' ')} ${n.definition}`).toLowerCase();
          let hits = 0;
          for (const tok of icdTokens) {
            if (hay.includes(tok)) hits += 1;
          }
          const score = icdTokens.length > 0 ? Math.min(0.95, 0.35 + (hits / icdTokens.length) * 0.6) : 0.4;
          return { n, hits, score };
        })
        .filter((x) => x.hits > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);

      for (const s of scored) {
        results.push(
          buildMappingResult({
            rawQuery: rawInput,
            normalizedQuery,
            intentLabel,
            inputType,
            namaste: s.n,
            icd: exactIcd,
            score: s.score,
            routingPath: 'icd-reverse-lookup',
            backendSource: 'canonical-verified-fallback',
            parentCategory: cache.icdParentMap.get(exactIcd.code.toUpperCase()) || null,
          })
        );
      }
    }
  }

  // Case 1b: Multi-agent pipeline (linguistic -> retrieval -> LLM judge -> FHIR) via FastAPI + Ollama
  if (results.length === 0 && health.fastapiOk) {
    const agent = await runAgenticPipeline(effectiveQuery);
    if (agent?.no_match) {
      // The agents decided this is not a medical term: report that instead of falling back to a forced match
      noMatchReason = agent.no_match_reason || "This doesn't look like a disease, symptom or code.";
      sourceUsed = 'Multi-Agent Pipeline (LangGraph) + Ollama LLM Judge';
    } else if (agent && agent.selected_mapping) {
      const pairs = agent.candidate_pairs || [];
      const verdicts = agent.judge_verdicts || [];
      // Rank candidates by the judge's final score (LLM 60% + vector 40%), best first
      const ranked = verdicts
        .filter((v) => pairs[v.id])
        .sort((a, b) => b.final_score - a.final_score)
        .slice(0, 5);

      for (const v of ranked) {
        const pair = pairs[v.id];
        const namRec =
          cache.namasteByCode.get(pair.namaste_code.toUpperCase()) ||
          cache.namasteList.find((n) => n.name === pair.namaste_name) ||
          null;
        const icdRec = cache.icdByCode.get(pair.icd11_code.toUpperCase()) || null;
        results.push(
          buildMappingResult({
            rawQuery: rawInput,
            normalizedQuery,
            intentLabel,
            inputType,
            namaste: namRec,
            fallbackNamasteCode: pair.namaste_code,
            fallbackNamasteName: pair.namaste_name,
            icd: icdRec,
            fallbackIcdCode: pair.icd11_code,
            fallbackIcdName: pair.icd11_name,
            fallbackIcdSynonyms: pair.icd11_synonyms,
            score: Math.min(1, Math.max(0, v.final_score)),
            routingPath: 'agentic-pipeline',
            backendSource: 'fastapi-semantic',
            parentCategory: icdRec ? cache.icdParentMap.get(icdRec.code.toUpperCase()) || null : null,
          })
        );
      }

      if (results.length > 0) {
        const llmUsed = Boolean(agent.llm_used);
        sourceUsed = llmUsed
          ? 'Multi-Agent Pipeline (LangGraph) + Ollama LLM Judge'
          : 'Multi-Agent Pipeline (LangGraph) · rule-based mode';
        agentic = {
          llmUsed,
          model: llmUsed ? await getAgenticModelName() : 'rules',
          systemDetected: agent.system_detected || 'Unknown',
          englishMeaning: agent.english_query || '',
          extractedSymptoms: agent.extracted_symptoms || [],
          expandedQueries: agent.expanded_queries || [],
          retryCount: agent.retry_count || 0,
          confidenceTier: agent.confidence_tier || '',
          linearization: agent.linearization_type || '',
          validationPassed: Boolean(agent.validation_passed),
          justification: agent.clinical_justification || '',
          judgeVerdicts: verdicts,
          auditTrail: agent.audit_trail || [],
          fhirBundle: agent.fhir_bundle || null,
          fhirIssues: agent.fhir_issues || [],
        };
      }
    }
  }

  // Case 2: Call FastAPI Semantic Engine (directly or via Express /api/search/translate)
  if (results.length === 0 && !noMatchReason && (health.fastapiOk || health.expressOk)) {
    let apiItems: RawSearchApiItem[] | null = null;
    let backendUsed: MappingResult['confidence']['backendSource'] = 'fastapi-semantic';

    if (health.expressOk) {
      try {
        const expRes = await fetch(`${EXPRESS_URL}/search/translate?q=${encodeURIComponent(effectiveQuery)}`, {
          signal: AbortSignal.timeout(5000),
          cache: 'no-store',
        });
        if (expRes.ok) {
          const json = await expRes.json();
          if (Array.isArray(json?.data) && json.data.length > 0) {
            apiItems = json.data;
            backendUsed = 'express-gateway';
            sourceUsed = 'Express API Gateway -> FastAPI Semantic Service';
          }
        }
      } catch {
        // try direct FastAPI next
      }
    }

    if (!apiItems && health.fastapiOk) {
      try {
        const faRes = await fetch(`${FASTAPI_URL}/search?q=${encodeURIComponent(effectiveQuery)}`, {
          signal: AbortSignal.timeout(5000),
          cache: 'no-store',
        });
        if (faRes.ok) {
          const json = await faRes.json();
          if (Array.isArray(json) && json.length > 0) {
            apiItems = json;
            backendUsed = 'fastapi-semantic';
            sourceUsed = 'FastAPI Semantic Vector Service (:8004)';
          }
        }
      } catch {
        // fall through to Express / canonical search
      }
    }

    if (apiItems && apiItems.length > 0) {
      for (const item of apiItems.slice(0, 5)) {
        const namCode = String(item.NAMASTE_code || '').trim();
        const icdCode = String(item.closest_ICD11_code || '').trim();
        const namRec =
          cache.namasteByCode.get(namCode.toUpperCase()) ||
          cache.namasteList.find((n) => n.name === item.NAMASTE_text) ||
          null;
        const icdRec = cache.icdByCode.get(icdCode.toUpperCase()) || null;
        const scoreVal = typeof item.similarity_score === 'number' ? item.similarity_score : 0.75;
        const isExactHit = Boolean(exactNamaste && exactNamaste.code.toUpperCase() === namCode.toUpperCase());

        results.push(
          buildMappingResult({
            rawQuery: rawInput,
            normalizedQuery,
            intentLabel,
            inputType,
            namaste: namRec,
            fallbackNamasteCode: namCode,
            fallbackNamasteName: item.NAMASTE_text,
            icd: icdRec,
            fallbackIcdCode: icdCode,
            fallbackIcdName: item.closest_ICD11_name,
            fallbackIcdSynonyms: item.closest_ICD11_synonyms,
            score: scoreVal,
            routingPath: isExactHit ? 'fast-path-exact' : 'semantic-vector',
            backendSource: backendUsed,
            parentCategory: icdRec ? cache.icdParentMap.get(icdRec.code.toUpperCase()) || null : null,
          })
        );
      }
    }
  }

  // Case 3: Resilient canonical exact + lexical scoring fallback when FastAPI/Express are offline
  if (results.length === 0 && !noMatchReason) {
    sourceUsed = 'Canonical Dataset Verified Index (Backend Services Offline)';
    const tokens = normLower.split(/[^a-z0-9]+/).filter((t) => t.length > 1);

    const scoredNamaste = cache.namasteList
      .map((n) => {
        const codeNorm = n.code.toLowerCase();
        const nameNorm = normalizeTerminology(n.name).toLowerCase();
        const engNorm = normalizeTerminology(n.english_name).toLowerCase();
        const origNorm = normalizeTerminology(n.original_term).toLowerCase();
        const synNorm = normalizeTerminology(n.synonyms.join(' ')).toLowerCase();
        const defNorm = normalizeTerminology(n.definition).toLowerCase();

        if (codeNorm === normLower || nameNorm === normLower || origNorm === normLower) {
          return { n, score: 1.0, isExact: true };
        }
        let score = 0;
        if (nameNorm.includes(normLower) || engNorm.includes(normLower) || synNorm.includes(normLower)) {
          score = 0.86;
        } else if (tokens.length > 0) {
          const hay = `${codeNorm} ${nameNorm} ${engNorm} ${origNorm} ${synNorm} ${defNorm}`;
          const matched = tokens.filter((t) => hay.includes(t)).length;
          if (matched > 0) {
            score = 0.35 + (matched / tokens.length) * 0.45;
          }
        }
        return { n, score, isExact: false };
      })
      .filter((x) => x.score > 0.35)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    for (const item of scoredNamaste) {
      // Find best matching ICD-11 entry for this NAMASTE item
      const namTokens = normalizeTerminology(
        `${item.n.name} ${item.n.english_name} ${item.n.synonyms.join(' ')} ${item.n.definition}`
      )
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length > 3 && !['pattern', 'disorder', 'ayurveda', 'siddha', 'unani', 'tm2'].includes(t));

      let bestIcd: ICD11Record | null = null;
      let bestIcdHits = 0;
      for (const icd of cache.icdList) {
        const hay = normalizeTerminology(`${icd.name} ${icd.normalized_synonyms}`).toLowerCase();
        let hits = 0;
        for (const t of namTokens) {
          if (hay.includes(t)) hits += 1;
        }
        if (hits > bestIcdHits) {
          bestIcdHits = hits;
          bestIcd = icd;
        }
      }

      if (!bestIcd && cache.icdList.length > 0) {
        bestIcd = cache.icdList[0];
      }

      results.push(
        buildMappingResult({
          rawQuery: rawInput,
          normalizedQuery,
          intentLabel,
          inputType,
          namaste: item.n,
          icd: bestIcd,
          score: item.isExact ? 1.0 : Math.round(item.score * 1000) / 1000,
          routingPath: item.isExact ? 'fast-path-exact' : 'express-fuzzy',
          backendSource: 'canonical-verified-fallback',
          parentCategory: bestIcd ? cache.icdParentMap.get(bestIcd.code.toUpperCase()) || null : null,
        })
      );
    }
  }

  return {
    success: true,
    query: effectiveQuery,
    backendStatus: {
      fastapiOnline: health.fastapiOk,
      expressOnline: health.expressOk,
      sourceUsed,
    },
    results,
    latencyMs: Date.now() - start,
    agentic,
    noMatchReason,
  };
}
