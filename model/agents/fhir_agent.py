"""
Agent 4: FHIR Interoperability & Compliance Agent
Builds an HL7 FHIR R4 Bundle (ABDM-style) from the judge's verdict, then self-validates it.
Smarter than before:
  - picks the correct ICD-11 code system for TM2 vs MMS
  - marks low-confidence mappings as 'provisional' (not 'confirmed') so they are not auto-committed
  - adds a Provenance resource carrying the agent audit trail
  - runs structural checks and reports any issues in `fhir_issues`
"""

from datetime import datetime
import uuid
from .state import AgenticConversionState

ICD_SYSTEMS = {
    "MMS": "http://id.who.int/icd/release/11/mms",
    "TM2": "http://id.who.int/icd/release/11/tm2",
}
EXT = "http://healthcodebridge.org/fhir/StructureDefinition/"


class FHIRAgent:
    def __init__(self):
        self.agent_name = "FHIR_Interoperability_Agent"

    @staticmethod
    def validate(bundle: dict) -> list:
        issues = []
        if bundle.get("resourceType") != "Bundle":
            issues.append("resourceType must be 'Bundle'")
        entries = bundle.get("entry", [])
        types = [e.get("resource", {}).get("resourceType") for e in entries]
        if entries:
            for needed in ("Patient", "Condition"):
                if needed not in types:
                    issues.append(f"missing {needed} resource")
            for e in entries:
                r = e.get("resource", {})
                if r.get("resourceType") == "Condition":
                    codings = r.get("code", {}).get("coding", [])
                    if len(codings) < 2:
                        issues.append("Condition should be dual-coded (NAMASTE + ICD-11)")
                    for c in codings:
                        if not c.get("code") or not c.get("system"):
                            issues.append("coding is missing system or code")
        return issues

    def execute(self, state: AgenticConversionState) -> AgenticConversionState:
        mapping = state.get("selected_mapping")
        patient_id = state.get("patient_id") or f"PAT-ABHA-{uuid.uuid4().hex[:8].upper()}"
        bundle_id = f"bundle-agentic-{uuid.uuid4().hex[:12]}"
        condition_id = f"condition-{uuid.uuid4().hex[:8]}"
        now = datetime.utcnow().isoformat() + "Z"
        meta = {"lastUpdated": now, "source": "HealthCodeBridge-AgenticAI"}
        passed = state.get("validation_passed", False)
        lin = state.get("linearization_type", "MMS")

        if not mapping:
            bundle = {"resourceType": "Bundle", "id": bundle_id, "type": "collection", "meta": meta, "entry": []}
        else:
            audit_summary = [
                f"{a.get('agent')}: {a.get('decision')}" for a in state.get("audit_trail", [])
            ]
            bundle = {
                "resourceType": "Bundle", "id": bundle_id, "type": "collection", "meta": meta,
                "entry": [
                    {"fullUrl": f"urn:uuid:{patient_id}", "resource": {
                        "resourceType": "Patient", "id": patient_id,
                        "identifier": [{"system": "https://healthid.ndhm.gov.in", "value": patient_id}]}},
                    {"fullUrl": f"urn:uuid:{condition_id}", "resource": {
                        "resourceType": "Condition", "id": condition_id,
                        "clinicalStatus": {"coding": [{
                            "system": "http://terminology.hl7.org/CodeSystem/condition-clinical",
                            "code": "active", "display": "Active"}]},
                        "verificationStatus": {"coding": [{
                            "system": "http://terminology.hl7.org/CodeSystem/condition-ver-status",
                            "code": "provisional" if not passed or state.get("confidence_score", 0) < 0.70 else "confirmed",
                            "display": "Provisional (needs clinician review)" if not passed or state.get("confidence_score", 0) < 0.70 else "Confirmed"}]},
                        "subject": {"reference": f"Patient/{patient_id}"},
                        "code": {
                            "coding": [
                                {"system": "http://namaste.ayush.gov.in/codes",
                                 "code": mapping.get("namaste_code", "NAM000"),
                                 "display": mapping.get("namaste_name", "Unspecified"),
                                 "userSelected": True},
                                {"system": ICD_SYSTEMS.get(lin, ICD_SYSTEMS["MMS"]),
                                 "code": mapping.get("icd11_code", ""),
                                 "display": mapping.get("icd11_name", "Unspecified"),
                                 "extension": [
                                     {"url": EXT + "mapping-confidence", "valueDecimal": state.get("confidence_score", 0.0)},
                                     {"url": EXT + "icd-module", "valueString": lin},
                                     {"url": EXT + "clinical-justification", "valueString": state.get("clinical_justification", "")},
                                 ]},
                            ],
                            "text": f"{mapping.get('namaste_name')} / {mapping.get('icd11_name')}",
                        }}},
                    {"fullUrl": f"urn:uuid:prov-{condition_id}", "resource": {
                        "resourceType": "Provenance", "id": f"prov-{condition_id}",
                        "target": [{"reference": f"Condition/{condition_id}"}],
                        "recorded": now,
                        "agent": [{"who": {"display": "HealthCodeBridge multi-agent pipeline"}}],
                        "reason": [{"text": "; ".join(audit_summary)[:2000]}]}},
                ],
            }

        issues = self.validate(bundle)
        audit = state.get("audit_trail", [])
        audit.append({
            "agent": self.agent_name, "timestamp": now,
            "decision": f"Serialized dual-coded diagnosis into FHIR R4 Bundle [{bundle_id}]. "
                        + ("Validation passed." if not issues else f"Validation issues: {issues}"),
            "bundle_id": bundle_id,
            "resources_created": ["Patient", "Condition", "Provenance"] if mapping else [],
        })

        return {**state, "fhir_bundle": bundle, "fhir_issues": issues, "audit_trail": audit,
                "agent_status": "conversion_complete"}
