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

    # Agent 2: Semantic Discovery & Retrieval
    namaste_matches: List[Dict[str, Any]]
    icd11_matches: List[Dict[str, Any]]
    candidate_pairs: List[Dict[str, Any]]

    # Agent 3: Clinical Reasoning & Verification
    selected_mapping: Optional[Dict[str, Any]]
    clinical_justification: str
    confidence_score: float
    confidence_tier: str  # High, Medium, Low
    linearization_type: str  # TM2 vs MMS
    validation_passed: bool

    # Agent 4: FHIR Interoperability & Compliance
    fhir_bundle: Optional[Dict[str, Any]]
    
    # Audit & Monitoring
    audit_trail: List[Dict[str, Any]]
    agent_status: str
    error: Optional[str]
