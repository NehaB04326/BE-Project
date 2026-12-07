"""
Agent 1: Linguistic & Transliteration Triage Agent
Specialized in multilingual diacritics stripping, language/system identification,
and clinical entity/symptom extraction.
"""

import unicodedata
import re
from datetime import datetime
from .state import AgenticConversionState

class LinguisticAgent:
    def __init__(self):
        self.agent_name = "Linguistic_Triage_Agent"
        self.replacements = {
            'ś': 'sh', 'ṣ': 'sh', 'Ś': 'Sh', 'Ṣ': 'Sh',
            'ḥ': 'h', 'Ḥ': 'H',
            'ṟ': 'r', 'ẕ': 'z', 'ṭ': 't', 'ḍ': 'd', 'ṇ': 'n',
            'ā': 'a', 'ī': 'i', 'ū': 'u', 'ṛ': 'ri', 'ḷ': 'l',
            '‘': '', '’': '', '`': '', '\'': '', '“': '', '”': '',
            '—': '-', '–': '-', '\xa0': ' '
        }
        # Keywords indicating AYUSH domain
        self.ayurveda_keywords = {'vata', 'pitta', 'kapha', 'dosha', 'amavata', 'jvara', 'prameha', 'madhumeha', 'kasa', 'shwasa', 'arsha', 'ayurveda'}
        self.siddha_keywords = {'vatham', 'pitham', 'kabam', 'gunmam', 'keelvadham', 'azhal', 'vali', 'siddha'}
        self.unani_keywords = {'dam', 'balgham', 'safra', 'sauda', 'mizaj', 'su-i-mizaj', 'humma', 'waja-ul-mafasil', 'unani'}

    def normalize(self, text: str) -> str:
        if not text:
            return ""
        for k, v in self.replacements.items():
            text = text.replace(k, v)
        nfkd = unicodedata.normalize('NFKD', text)
        cleaned = ''.join([c for c in nfkd if not unicodedata.combining(c)])
        return ' '.join(cleaned.split()).strip()

    def detect_system(self, text: str) -> str:
        text_lower = text.lower()
        if any(k in text_lower for k in self.siddha_keywords):
            return "Siddha"
        if any(k in text_lower for k in self.unani_keywords):
            return "Unani"
        if any(k in text_lower for k in self.ayurveda_keywords):
            return "Ayurveda"
        return "Traditional Indian Medicine (General)"

    def extract_symptoms(self, text: str) -> list[str]:
        # Simple clinical entity extraction regex
        delimiters = r'[,;+\.\n]|and|with|associated with|accompanied by'
        parts = [p.strip() for p in re.split(delimiters, text, flags=re.IGNORECASE) if len(p.strip()) > 2]
        return parts or [text.strip()]

    def execute(self, state: AgenticConversionState) -> AgenticConversionState:
        raw_text = state.get("raw_query", "")
        cleaned = self.normalize(raw_text)
        detected_sys = self.detect_system(raw_text)
        symptoms = self.extract_symptoms(cleaned)
        
        timestamp = datetime.utcnow().isoformat() + "Z"
        step_log = {
            "agent": self.agent_name,
            "timestamp": timestamp,
            "decision": f"Identified medical system as [{detected_sys}]. Normalized diacritics and extracted {len(symptoms)} clinical terms.",
            "normalized_query": cleaned,
            "symptoms_identified": symptoms
        }

        audit = state.get("audit_trail", [])
        audit.append(step_log)

        return {
            **state,
            "system_detected": detected_sys,
            "cleaned_tokens": cleaned,
            "phonetic_query": cleaned,
            "extracted_symptoms": symptoms,
            "audit_trail": audit,
            "agent_status": "linguistic_analysis_complete"
        }
