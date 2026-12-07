import fs from 'fs';
import path from 'path';
import type {
  ActivityLogEntry,
  ICD11Record,
  ICDClassification,
  MedicineSystem,
  NamasteRecord,
  PatientConsentRecord,
} from '@/types/healthcode';

interface CanonicalCache {
  namasteList: NamasteRecord[];
  icdList: ICD11Record[];
  namasteByCode: Map<string, NamasteRecord>;
  icdByCode: Map<string, ICD11Record>;
  icdParentMap: Map<string, string | null>;
  systemCounts: { Ayurveda: number; Siddha: number; Unani: number };
  classificationCounts: { TM2: number; MMS: number };
}

declare global {
  var __healthcodeCache: CanonicalCache | undefined;
}

const DIACRITIC_REPLACEMENTS: Record<string, string> = {
  ś: 'sh',
  ṣ: 'sh',
  Ś: 'Sh',
  Ṣ: 'Sh',
  ḥ: 'h',
  Ḥ: 'H',
  ṟ: 'r',
  ẕ: 'z',
  ṭ: 't',
  ḍ: 'd',
  ṇ: 'n',
  ā: 'a',
  ī: 'i',
  ū: 'u',
  ṛ: 'ri',
  ḷ: 'l',
  '‘': '',
  '’': '',
  '`': '',
  "'": '',
  '“': '',
  '”': '',
  '—': '-',
  '–': '-',
  '\u00a0': ' ',
};

export function normalizeTerminology(text: string): string {
  if (!text || typeof text !== 'string') return '';
  let out = text;
  for (const [k, v] of Object.entries(DIACRITIC_REPLACEMENTS)) {
    out = out.split(k).join(v);
  }
  return out
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanQueryDisplay(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

/**
 * Extracts natural search terms from conversational voice commands such as:
 * "Find the NAMASTE code for Amavata."
 * "Search for a disease associated with joint pain and inflammation."
 */
export function parseVoiceCommandIntent(transcript: string): {
  extractedQuery: string;
  intentLabel: string;
} {
  const cleaned = transcript.trim().replace(/[.?!]+$/, '');
  const patterns: { regex: RegExp; label: string }[] = [
    { regex: /^(?:find|get|show|lookup|look up)\s+(?:the\s+)?(?:namaste|icd-?11|icd)\s+(?:code|mapping|match)\s+(?:for|of)\s+(.+)$/i, label: 'Direct Code Mapping Intent' },
    { regex: /^(?:search|look)\s+for\s+(?:a\s+)?(?:disease|condition|disorder)\s+(?:associated\s+with|with|having|for)\s+(.+)$/i, label: 'Symptom / Clinical Search Intent' },
    { regex: /^(?:what\s+is\s+the\s+)?(?:namaste|icd-?11)\s+(?:code|mapping)\s+(?:for|of)\s+(.+)$/i, label: 'Terminology Lookup Intent' },
    { regex: /^(?:explain|describe)\s+(?:the\s+difference\s+between\s+)?(.+)$/i, label: 'Clinical Explanation Intent' },
  ];

  for (const { regex, label } of patterns) {
    const match = cleaned.match(regex);
    if (match && match[1]) {
      return {
        extractedQuery: match[1].trim(),
        intentLabel: label,
      };
    }
  }
  return {
    extractedQuery: cleaned,
    intentLabel: 'Direct Clinical Query',
  };
}

function resolveDataDir(): string {
  const envDir = process.env.CANONICAL_DATA_DIR || '../backend/data';
  const candidates = [
    path.resolve(/*turbopackIgnore: true*/ process.cwd(), envDir),
    path.resolve(/*turbopackIgnore: true*/ process.cwd(), '../backend/data'),
    path.resolve(/*turbopackIgnore: true*/ process.cwd(), '../model'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'canonical_namaste.json'))) {
      return dir;
    }
  }
  return candidates[0];
}

function getDashDepth(rawName: string): number {
  if (!rawName) return 0;
  const match = rawName.match(/^((?:-\s*)+)/);
  if (!match) return 0;
  return (match[1].match(/-/g) || []).length;
}

export function classifyICDRecord(name: string, code: string): ICDClassification {
  if (name.includes('(TM2)') || /^S[A-Z0-9]{2,}/.test(code.trim().toUpperCase())) {
    return 'TM2';
  }
  return 'MMS';
}

export function getCanonicalCache(): CanonicalCache {
  if (globalThis.__healthcodeCache) {
    return globalThis.__healthcodeCache;
  }

  const dataDir = resolveDataDir();
  const namastePath = path.join(dataDir, 'canonical_namaste.json');
  const icdPath = path.join(dataDir, 'canonical_icd11.json');

  const rawNamaste: Record<string, unknown>[] = fs.existsSync(namastePath)
    ? JSON.parse(fs.readFileSync(namastePath, 'utf-8'))
    : [];
  const rawIcd: Record<string, unknown>[] = fs.existsSync(icdPath)
    ? JSON.parse(fs.readFileSync(icdPath, 'utf-8'))
    : [];

  const namasteByCode = new Map<string, NamasteRecord>();
  const systemCounts = { Ayurveda: 0, Siddha: 0, Unani: 0 };

  const namasteList: NamasteRecord[] = rawNamaste.map((row) => {
    const sys = (String(row.system || 'Unknown')) as MedicineSystem;
    if (sys === 'Ayurveda') systemCounts.Ayurveda += 1;
    else if (sys === 'Siddha') systemCounts.Siddha += 1;
    else if (sys === 'Unani') systemCounts.Unani += 1;

    const rec: NamasteRecord = {
      system: sys,
      code: String(row.code || '').trim(),
      name: String(row.name || '').trim(),
      original_term: String(row.original_term || '').trim(),
      vernacular: String(row.vernacular || '').trim(),
      english_name: String(row.english_name || '').trim(),
      definition: String(row.definition || '').trim(),
      synonyms: Array.isArray(row.synonyms)
        ? row.synonyms.map((s) => String(s).trim()).filter(Boolean)
        : row.synonyms
        ? [String(row.synonyms).trim()]
        : [],
    };
    if (rec.code) {
      namasteByCode.set(rec.code.toUpperCase(), rec);
      // Also index stripped parenthetical code e.g. "SR11 (AAA-1)" -> "SR11" and "AAA-1"
      const parenMatch = rec.code.match(/^([A-Z0-9.-]+)\s*\(([^)]+)\)/i);
      if (parenMatch) {
        namasteByCode.set(parenMatch[1].trim().toUpperCase(), rec);
        namasteByCode.set(parenMatch[2].trim().toUpperCase(), rec);
      }
    }
    return rec;
  });

  const icdByCode = new Map<string, ICD11Record>();
  const icdParentMap = new Map<string, string | null>();
  const classificationCounts = { TM2: 0, MMS: 0 };
  const depthStack: { depth: number; label: string }[] = [];

  const icdList: ICD11Record[] = rawIcd.map((row) => {
    const code = String(row.code || '').trim();
    const name = String(row.name || '').trim();
    const rawName = String(row.raw_name || name).trim();
    const depth = getDashDepth(rawName);
    const classification = classifyICDRecord(name, code);

    if (classification === 'TM2') classificationCounts.TM2 += 1;
    else classificationCounts.MMS += 1;

    while (depthStack.length > 0 && depthStack[depthStack.length - 1].depth >= depth) {
      depthStack.pop();
    }
    const parentLabel = depthStack.length > 0 ? depthStack[depthStack.length - 1].label : null;
    depthStack.push({ depth, label: `${code} — ${name}` });

    const rec: ICD11Record = {
      code,
      name,
      raw_name: rawName,
      parent_hierarchy: depthStack.slice(0, -1).map((d) => d.label),
      classification,
      synonyms: String(row.synonyms || '').trim(),
      normalized_synonyms: String(row.normalized_synonyms || '').trim(),
      problem: String(row.problem || '').trim(),
    };

    if (code) {
      icdByCode.set(code.toUpperCase(), rec);
      icdParentMap.set(code.toUpperCase(), parentLabel);
    }
    return rec;
  });

  globalThis.__healthcodeCache = {
    namasteList,
    icdList,
    namasteByCode,
    icdByCode,
    icdParentMap,
    systemCounts,
    classificationCounts,
  };
  return globalThis.__healthcodeCache;
}

// ---------------- Runtime Persistence (Logs & Consents) ----------------
function getRuntimeDir(): string {
  const dir = path.resolve(process.cwd(), '.runtime-data');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

const DEFAULT_LOGS: ActivityLogEntry[] = [
  {
    id: 'seed-log-1',
    timestamp: '2026-12-07T09:15:00.000Z',
    action: 'TRANSLATE_CODE',
    actor: 'Dr. Ananya Kulkarni (Demo)',
    details: 'Mapped Amavata (SR11 / Ayurveda) to ICD-11 TM2 Rheumatism pattern (Demo seed entry)',
    query: 'Amavata',
    namasteCode: 'SR11 (AAA-1)',
    icdCode: 'SP11',
    confidence: 'High',
    status: 'Success',
    isDemoSeed: true,
  },
  {
    id: 'seed-log-2',
    timestamp: '2026-12-07T09:42:00.000Z',
    action: 'FHIR_BUNDLE_VALIDATED',
    actor: 'ABDM Gateway (Demo)',
    details: 'Validated dual-coded FHIR R4 Condition bundle for Outpatient Registration (Demo seed entry)',
    namasteCode: 'AAA1.1',
    icdCode: 'SK00',
    confidence: 'High',
    status: 'Success',
    isDemoSeed: true,
  },
  {
    id: 'seed-log-3',
    timestamp: '2026-12-07T10:10:00.000Z',
    action: 'CLINICAL_REVIEW_FLAG',
    actor: 'Dr. R. Deshmukh (Demo)',
    details: 'Flagged generic symptom query for physician review (Demo seed entry)',
    query: 'general weakness and mild fever',
    confidence: 'Low',
    status: 'Flagged',
    isDemoSeed: true,
  },
];

const DEFAULT_CONSENTS: PatientConsentRecord[] = [
  {
    id: 'consent-demo-001',
    patientId: 'ABHA-27-8941-2201',
    patientAlias: 'Patient #2201 (Demo Record)',
    status: 'Active',
    consentDate: '2026-11-18T10:30:00.000Z',
    updatedAt: '2026-11-18T10:30:00.000Z',
    purpose: 'AYUSH Outpatient Dual-Coding & ABDM EHR Exchange',
    permissions: {
      generalProcessing: true,
      aiAssistedMapping: true,
      providerSharing: true,
      anonymizedResearch: false,
    },
    history: [
      {
        timestamp: '2026-11-18T10:30:00.000Z',
        event: 'Initial electronic consent granted for outpatient care and dual coding',
        actor: 'Patient Portal (Demo)',
      },
    ],
    isDemoSeed: true,
  },
  {
    id: 'consent-demo-002',
    patientId: 'ABHA-27-6104-8832',
    patientAlias: 'Patient #8832 (Demo Record)',
    status: 'Active',
    consentDate: '2026-12-01T14:20:00.000Z',
    updatedAt: '2026-12-01T14:20:00.000Z',
    purpose: 'Insurance Claims Adjudication (NAMASTE to ICD-11)',
    permissions: {
      generalProcessing: true,
      aiAssistedMapping: true,
      providerSharing: true,
      anonymizedResearch: true,
    },
    history: [
      {
        timestamp: '2026-12-01T14:20:00.000Z',
        event: 'Granted care processing, AI terminology mapping, and anonymized research consent',
        actor: 'Clinic Desk (Demo)',
      },
    ],
    isDemoSeed: true,
  },
];

export function readActivityLogs(): ActivityLogEntry[] {
  const filePath = path.join(getRuntimeDir(), 'activity_logs.json');
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(DEFAULT_LOGS, null, 2), 'utf-8');
    return DEFAULT_LOGS;
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return DEFAULT_LOGS;
  }
}

export function appendActivityLog(entry: Omit<ActivityLogEntry, 'id' | 'timestamp'>): ActivityLogEntry {
  const logs = readActivityLogs();
  const fullEntry: ActivityLogEntry = {
    ...entry,
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    isDemoSeed: false,
  };
  const updated = [fullEntry, ...logs].slice(0, 500);
  fs.writeFileSync(path.join(getRuntimeDir(), 'activity_logs.json'), JSON.stringify(updated, null, 2), 'utf-8');
  return fullEntry;
}

export function readConsents(): PatientConsentRecord[] {
  const filePath = path.join(getRuntimeDir(), 'consents.json');
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(DEFAULT_CONSENTS, null, 2), 'utf-8');
    return DEFAULT_CONSENTS;
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return DEFAULT_CONSENTS;
  }
}

export function saveConsents(consents: PatientConsentRecord[]): void {
  fs.writeFileSync(path.join(getRuntimeDir(), 'consents.json'), JSON.stringify(consents, null, 2), 'utf-8');
}
