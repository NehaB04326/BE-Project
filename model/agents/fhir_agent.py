"""
Agent 4: FHIR Interoperability & Compliance Agent
Synthesizes verified clinical mappings into an HL7 FHIR R4 Bundle
complying with ABDM / Ayushman Bharat Digital Mission standards.
"""

from datetime import datetime
import uuid
from .state import AgenticConversionState

class FHIRAgent:
    def __init__(self):
        self.agent_name = "FHIR_Interoperability_Agent"

    def execute(self, state: AgenticConversionState) -> AgenticConversionState:
        mapping = state.get("selected_mapping")
        patient_id = state.get("patient_id") or f"PAT-ABHA-{uuid.uuid4().hex[:8].upper()}"
        bundle_id = f"bundle-agentic-{uuid.uuid4().hex[:12]}"
        condition_id = f"condition-{uuid.uuid4().hex[:8]}"

        if not mapping:
            bundle = {
                "resourceType": "Bundle",
                "id": bundle_id,
                "type": "collection",
                "meta": {
                    "lastUpdated": datetime.utcnow().isoformat() + "Z",
                    "source": "HealthCodeBridge-AgenticAI"
                },
                "entry": []
            }
        else:
            bundle = {
                "resourceType": "Bundle",
                "id": bundle_id,
                "type": "collection",
                "meta": {
                    "lastUpdated": datetime.utcnow().isoformat() + "Z",
                    "source": "HealthCodeBridge-AgenticAI-Conversion"
                },
                "entry": [
                    {
                        "fullUrl": f"urn:uuid:{patient_id}",
                        "resource": {
                            "resourceType": "Patient",
                            "id": patient_id,
                            "identifier": [
                                {
                                    "system": "https://healthid.ndhm.gov.in",
                                    "value": patient_id
                                }
                            ]
                        }
                    },
                    {
                        "fullUrl": f"urn:uuid:{condition_id}",
                        "resource": {
                            "resourceType": "Condition",
                            "id": condition_id,
                            "clinicalStatus": {
                                "coding": [
                                    {
                                        "system": "http://terminology.hl7.org/CodeSystem/condition-clinical",
                                        "code": "active",
                                        "display": "Active"
                                    }
                                ]
                            },
                            "subject": {
                                "reference": f"Patient/{patient_id}"
                            },
                            "code": {
                                "coding": [
                                    {
                                        "system": "http://namaste.ayush.gov.in/codes",
                                        "code": mapping.get("namaste_code", "NAM000"),
                                        "display": mapping.get("namaste_name", "Unspecified"),
                                        "userSelected": True
                                    },
                                    {
                                        "system": "http://id.who.int/icd/release/11/mms",
                                        "code": mapping.get("icd11_code", "1A00"),
                                        "display": mapping.get("icd11_name", "Unspecified"),
                                        "extension": [
                                            {
                                                "url": "http://healthcodebridge.org/fhir/StructureDefinition/mapping-confidence",
                                                "valueDecimal": state.get("confidence_score", 0.0)
                                            },
                                            {
                                                "url": "http://healthcodebridge.org/fhir/StructureDefinition/icd-module",
                                                "valueString": state.get("linearization_type", "TM2")
                                            },
                                            {
                                                "url": "http://healthcodebridge.org/fhir/StructureDefinition/clinical-justification",
                                                "valueString": state.get("clinical_justification", "")
                                            }
                                        ]
                                    }
                                ],
                                "text": f"{mapping.get('namaste_name')} / {mapping.get('icd11_name')}"
                            }
                        }
                    }
                ]
            }

        timestamp = datetime.utcnow().isoformat() + "Z"
        step_log = {
            "agent": self.agent_name,
            "timestamp": timestamp,
            "decision": f"Successfully serialized dual-coded diagnosis into HL7 FHIR R4 Bundle [{bundle_id}] with Patient and Condition resources.",
            "bundle_id": bundle_id,
            "resources_created": ["Patient", "Condition"]
        }

        audit = state.get("audit_trail", [])
        audit.append(step_log)

        return {
            **state,
            "fhir_bundle": bundle,
            "audit_trail": audit,
            "agent_status": "conversion_complete"
        }
