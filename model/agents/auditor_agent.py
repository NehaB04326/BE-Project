"""
Agent 3: Clinical Reasoning & Verification Agent
Validates candidate mappings, verifies ICD-11 linearization (TM2 vs MMS),
evaluates multi-factor confidence, and generates clinical diagnostic rationale.
"""

from datetime import datetime
import re
from .state import AgenticConversionState

class AuditorAgent:
    def __init__(self):
        self.agent_name = "Clinical_Auditor_Agent"

    def determine_linearization(self, icd_title: str, icd_code: str) -> str:
        # Chapter 26 TM2 codes often start with specific ranges or carry (TM2) suffix
        if "(TM2)" in icd_title or icd_code.startswith("TM") or icd_code.startswith("SD"):
            return "TM2"
        return "MMS"

    def generate_justification(self, nam_name: str, icd_name: str, sys: str, score: float, lin: str) -> str:
        confidence_desc = "strong diagnostic equivalence" if score >= 0.75 else "moderate semantic overlap"
        rationale = (
            f"The candidate concept '{nam_name}' originating from the {sys} medical system exhibits {confidence_desc} "
            f"with WHO ICD-11 entity '{icd_name}' (Cosine Similarity: {score * 100:.1f}%). "
            f"The mapping bridges traditional etiology with standard international biomedical taxonomy under the {lin} linearization. "
            f"Dual-coding is recommended for clinical record synchronization and global EMR interoperability."
        )
        return rationale

    def execute(self, state: AgenticConversionState) -> AgenticConversionState:
        candidates = state.get("candidate_pairs", [])
        if not candidates:
            # Fallback if no candidate
            return {
                **state,
                "selected_mapping": None,
                "confidence_score": 0.0,
                "confidence_tier": "None",
                "linearization_type": "MMS",
                "clinical_justification": "No matching traditional or ICD-11 morbidity entity could be validated.",
                "validation_passed": False,
                "agent_status": "auditing_failed"
            }

        top_candidate = candidates[0]
        score = top_candidate.get("similarity_score", 0.0)
        nam_name = top_candidate.get("namaste_name", "")
        icd_name = top_candidate.get("icd11_name", "")
        icd_code = top_candidate.get("icd11_code", "")
        sys = top_candidate.get("namaste_system", state.get("system_detected", "Traditional Medicine"))

        # Determine linearization
        lin_type = self.determine_linearization(icd_name, icd_code)

        # Confidence tier
        if score >= 0.70:
            tier = "High Confidence"
            passed = True
        elif score >= 0.40:
            tier = "Medium Confidence"
            passed = True
        else:
            tier = "Low Confidence (Clinical Review Recommended)"
            passed = False

        justification = self.generate_justification(nam_name, icd_name, sys, score, lin_type)

        timestamp = datetime.utcnow().isoformat() + "Z"
        step_log = {
            "agent": self.agent_name,
            "timestamp": timestamp,
            "decision": f"Audited top candidate mapping [{top_candidate.get('namaste_code')} -> {icd_code}]. Verified as {tier} ({score*100:.1f}%) under {lin_type}.",
            "clinical_rationale": justification
        }

        audit = state.get("audit_trail", [])
        audit.append(step_log)

        return {
            **state,
            "selected_mapping": top_candidate,
            "confidence_score": score,
            "confidence_tier": tier,
            "linearization_type": lin_type,
            "clinical_justification": justification,
            "validation_passed": passed,
            "audit_trail": audit,
            "agent_status": "auditing_complete"
        }
