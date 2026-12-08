export type MedicineSystem = 'Ayurveda' | 'Siddha' | 'Unani' | 'Unknown';
export type ICDClassification = 'TM2' | 'MMS';
export type ConfidenceLevel = 'High' | 'Medium' | 'Low';
export type SearchMode = 'auto' | 'disease' | 'code' | 'voice';

export interface NamasteRecord {
  system: MedicineSystem;
  code: string;
  name: string;
  original_term: string;
  vernacular: string;
  english_name: string;
  definition: string;
  synonyms: string[];
}

export interface ICD11Record {
  code: string;
  name: string;
  raw_name: string;
  parent_hierarchy?: string[];
  classification: ICDClassification;
  synonyms: string;
  normalized_synonyms: string;
  problem: string;
}

export interface MappingResult {
  id: string;
  input: {
    rawQuery: string;
    normalizedQuery: string;
    detectedIntent: string;
    inputType: 'NAMASTE Code' | 'ICD-11 Code' | 'Disease Name / Symptom' | 'Voice Query';
    recognizedTerminology: string;
  };
  namaste: {
    code: string;
    officialName: string;
    originalTerm: string;
    vernacular: string;
    englishName: string;
    system: MedicineSystem;
    description: string;
    synonyms: string[];
  };
  icd11: {
    code: string;
    title: string;
    classification: ICDClassification;
    parentCategory: string | null;
    officialDescription: string;
    synonyms: string[];
    problemNote?: string;
  };
  confidence: {
    score: number; // 0 to 1
    percentage: number;
    level: ConfidenceLevel;
    routingPath: 'fast-path-exact' | 'semantic-vector' | 'express-fuzzy' | 'icd-reverse-lookup' | 'agentic-pipeline';
    backendSource: 'fastapi-semantic' | 'express-gateway' | 'canonical-verified-fallback';
    explanation: string;
  };
  clinicalDescription: {
    whatIsIt: string;
    traditionalPerspective: string;
    associatedSigns: string[];
    relevantTerminology: string[];
    namasteVsIcdDifference: string;
    mappingExplanation: string;
    clinicalConsiderations: string;
    sources: string[];
    isOfficialData: boolean;
  };
  flaggedForReview?: boolean;
}

export interface AgentJudgeVerdict {
  id: number;
  namaste_code: string;
  icd11_code: string;
  llm_score: number | null;
  vector_score: number;
  final_score: number;
  reason: string;
}

export interface AgentAuditStep {
  agent: string;
  timestamp: string;
  mode?: 'llm' | 'rules';
  decision: string;
}

/** Output of the 4-agent LangGraph pipeline (Ollama LLM + semantic retrieval + judge + FHIR). */
export interface AgenticInsight {
  llmUsed: boolean;
  model: string;
  systemDetected: string;
  englishMeaning: string;
  extractedSymptoms: string[];
  expandedQueries: string[];
  retryCount: number;
  confidenceTier: string;
  linearization: string;
  validationPassed: boolean;
  justification: string;
  judgeVerdicts: AgentJudgeVerdict[];
  auditTrail: AgentAuditStep[];
  fhirBundle: Record<string, unknown> | null;
  fhirIssues: string[];
}

export interface TranslateApiResponse {
  success: boolean;
  query: string;
  backendStatus: {
    fastapiOnline: boolean;
    expressOnline: boolean;
    sourceUsed: string;
  };
  results: MappingResult[];
  latencyMs: number;
  agentic?: AgenticInsight | null;
  noMatchReason?: string | null;
  error?: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  action:
    | 'TRANSLATE_CODE'
    | 'EXACT_CODE_LOOKUP'
    | 'VOICE_QUERY'
    | 'FHIR_BUNDLE_GENERATED'
    | 'FHIR_BUNDLE_VALIDATED'
    | 'BULK_TRANSLATION'
    | 'CSV_UPLOAD'
    | 'CLINICAL_REVIEW_FLAG'
    | 'CONSENT_UPDATED'
    | 'CONSENT_REVOKED';
  actor: string;
  details: string;
  query?: string;
  namasteCode?: string;
  icdCode?: string;
  confidence?: ConfidenceLevel;
  status: 'Success' | 'Flagged' | 'Failed';
  isDemoSeed?: boolean;
}

export interface PatientConsentRecord {
  id: string;
  patientId: string;
  patientAlias: string;
  status: 'Active' | 'Revoked' | 'Pending';
  consentDate: string;
  updatedAt: string;
  purpose: string;
  permissions: {
    generalProcessing: boolean;
    aiAssistedMapping: boolean;
    providerSharing: boolean;
    anonymizedResearch: boolean;
  };
  history: {
    timestamp: string;
    event: string;
    actor: string;
  }[];
  isDemoSeed?: boolean;
}

export interface DashboardMetrics {
  totalNamasteCodes: number;
  totalIcd11Codes: number;
  systemBreakdown: {
    Ayurveda: number;
    Siddha: number;
    Unani: number;
  };
  classificationDistribution: {
    name: string;
    value: number;
  }[];
  confidenceDistribution: {
    level: ConfidenceLevel;
    count: number;
  }[];
  totalSuccessfulMappings: number;
  totalPendingReviews: number;
  recentLogs: ActivityLogEntry[];
  backendHealth: {
    express: boolean;
    fastapi: boolean;
    namasteIndexed: number;
    icd11Indexed: number;
    embeddingDimensions: number;
  };
}
