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
from .grounding import Grounding

class LinguisticAgent:
    def __init__(self, grounding: Grounding = None):
        self.agent_name = "Linguistic_Triage_Agent"
        self.grounding = grounding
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

    CLINICAL_CHECK_PROMPT = (
        "You check whether text typed into a traditional-medicine coding tool is a disease or symptom term. "
        'Reply ONLY with JSON {"is_clinical": true or false}. '
        "TRUE: disease, symptom or condition names in English, or in transliterated Sanskrit, Tamil or Arabic/Urdu "
        '(examples: jwara, amavata, madhumeha, kasa, arsha, vali, humma, sool, "joint pain", "tummy ache"). '
        "FALSE: people's names (Sejal, Aryan, Neha), greetings, everyday objects or places, food, random letters, "
        "sentences that are not about health. If you do not recognise it as a disease or symptom, answer false."
    )

    def check_term(self, raw_text: str, cleaned: str):
        """Is this a medical term? Returns (verdict, grounded_words, reason).
        clinical if the LLM says so OR the words are in the data OR it is an exact code."""
        g = self.grounding
        if g and g.is_code(raw_text):
            return "clinical", [], "exact code"
        grounded = g.hits(cleaned) if g else []
        out = ask_json(self.CLINICAL_CHECK_PROMPT, f"Text: {raw_text}", temperature=0.0, timeout=60)
        if isinstance(out, dict):
            llm_says = out.get("is_clinical")
            llm_says = llm_says is True or str(llm_says).strip().lower() == "true"
            if llm_says or grounded:
                return "clinical", grounded, "AI check" if llm_says else "found in data"
            return "not_clinical", [], "the AI model and the dataset do not recognise it"
        # AI model unavailable: only the dataset can vouch for the term
        return ("clinical", grounded, "found in data") if grounded else ("unverified", [], "AI model offline")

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

        # Gate: is this a medical term at all? Stops names / gibberish before any search happens.
        term_check, grounded, check_note = self.check_term(raw_text, cleaned)
        if term_check == "not_clinical":
            audit = state.get("audit_trail", [])
            audit.append({
                "agent": self.agent_name,
                "timestamp": datetime.utcnow().isoformat() + "Z",
                "mode": "llm",
                "decision": f"'{raw_text}' does not look like a disease or symptom ({check_note}). Search skipped.",
            })
            return {
                **state,
                "cleaned_tokens": cleaned, "phonetic_query": cleaned,
                "term_check": term_check, "grounded_terms": [], "no_match": True,
                "no_match_reason": "This doesn't look like a disease, symptom or code.",
                "audit_trail": audit, "llm_used": True, "agent_status": "no_match",
            }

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
            "decision": f"Identified medical system as [{detected_sys}]. Normalized diacritics and extracted {len(symptoms)} clinical terms. Term check: {check_note}."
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
            "term_check": term_check,
            "grounded_terms": grounded,
            "no_match": False,
            "audit_trail": audit,
            "llm_used": state.get("llm_used", False) or llm_used,
            "agent_status": "linguistic_analysis_complete",
        }
