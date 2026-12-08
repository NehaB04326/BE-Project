"""
Agentic State Definition for HealthCode Bridge LangGraph Multi-Agent Architecture.
"""

from typing import TypedDict, List, Dict, Any, Optional

class AgenticConversionState(TypedDict):
    # Input
    raw_query: str
    patient_id: Optional[str]

    # Agent 1: Linguistic & Triage
    system_detected: str  # Ayurveda, Siddha, Unani, or General
    cleaned_tokens: str
    extracted_symptoms: List[str]
    phonetic_query: str
    english_query: str            # LLM: plain-English clinical meaning
    expanded_queries: List[str]   # LLM: synonyms / alternate phrasings
    term_check: str               # clinical | not_clinical | unverified (is the input a medical term?)
    grounded_terms: List[str]     # words of the query that occur in the NAMASTE / ICD-11 data
    no_match: bool                # input is not a medical term: stop, do not search
    no_match_reason: str

    # Agent 2: Semantic Discovery & Retrieval
    namaste_matches: List[Dict[str, Any]]
    icd11_matches: List[Dict[str, Any]]
    candidate_pairs: List[Dict[str, Any]]
    retry_count: int              # how many times the judge sent us back to retrieval

    # Agent 3: Clinical Reasoning & Verification (the judge)
    selected_mapping: Optional[Dict[str, Any]]
    clinical_justification: str
    confidence_score: float
    confidence_tier: str  # High, Medium, Low
    linearization_type: str  # TM2 vs MMS
    validation_passed: bool
    judge_verdicts: List[Dict[str, Any]]   # per-candidate LLM scores + reasons
    needs_retry: bool

    # Agent 4: FHIR Interoperability & Compliance
    fhir_bundle: Optional[Dict[str, Any]]
    fhir_issues: List[str]

    # Audit & Monitoring
    audit_trail: List[Dict[str, Any]]
    agent_status: str
    llm_used: bool
    error: Optional[str]
