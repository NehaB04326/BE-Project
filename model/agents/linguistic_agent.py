"""
Agent 1: Linguistic & Transliteration Triage Agent
Specialized in multilingual diacritics stripping, language/system identification,
and clinical entity/symptom extraction.
"""

import unicodedata
import re
from datetime import datetime
from .state import AgenticConversionState
from .llm import ask_json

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

    SYSTEM_PROMPT = (
        "You are an expert in Ayurveda, Siddha and Unani terminology (Sanskrit, Tamil, Arabic/Urdu "
        "transliterations) and in WHO ICD-11. Given a clinical term or description, reply ONLY with JSON: "
        '{"system": "Ayurveda|Siddha|Unani|General", '
        '"english_meaning": "short plain-English clinical meaning of the term", '
        '"symptoms": ["key symptoms or clinical entities"], '
        '"alternate_queries": ["up to 4 alternate English/biomedical phrasings or synonyms useful for search"]}. '
        "Do not invent diseases; if unsure keep english_meaning close to the input."
    )

    def execute(self, state: AgenticConversionState) -> AgenticConversionState:
        raw_text = state.get("raw_query", "")
        cleaned = self.normalize(raw_text)
        detected_sys = self.detect_system(raw_text)
        symptoms = self.extract_symptoms(cleaned)
        english, expanded = "", []
        llm_used = False

        # LLM pass: understand the term, not just strip characters
        out = ask_json(self.SYSTEM_PROMPT, f"Term: {raw_text}\nTransliterated: {cleaned}")
        if isinstance(out, dict):
            llm_used = True
            sys_llm = str(out.get("system", "")).strip()
            if sys_llm in {"Ayurveda", "Siddha", "Unani"}:
                detected_sys = sys_llm
            english = str(out.get("english_meaning", "")).strip()
            llm_syms = [str(x).strip() for x in out.get("symptoms", []) if str(x).strip()]
            if llm_syms:
                symptoms = llm_syms
            expanded = [str(x).strip() for x in out.get("alternate_queries", []) if str(x).strip()][:4]

        timestamp = datetime.utcnow().isoformat() + "Z"
        step_log = {
            "agent": self.agent_name,
            "timestamp": timestamp,
            "mode": "llm" if llm_used else "rules",
            "decision": f"Identified medical system as [{detected_sys}]. Normalized diacritics and extracted {len(symptoms)} clinical terms."
                        + (f" LLM meaning: '{english}'." if english else ""),
            "normalized_query": cleaned,
            "symptoms_identified": symptoms,
            "expanded_queries": expanded,
        }

        audit = state.get("audit_trail", [])
        audit.append(step_log)

        return {
            **state,
            "system_detected": detected_sys,
            "cleaned_tokens": cleaned,
            "phonetic_query": cleaned,
            "extracted_symptoms": symptoms,
            "english_query": english,
            "expanded_queries": expanded,
            "audit_trail": audit,
            "llm_used": state.get("llm_used", False) or llm_used,
            "agent_status": "linguistic_analysis_complete",
        }
