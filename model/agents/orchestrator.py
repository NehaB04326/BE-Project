"""
Master Orchestrator Agent (LangGraph Workflow)
Coordinates the multi-agent pipeline from raw clinical text to verified dual-coded FHIR R4 Bundle.
"""

from typing import Dict, Any, Optional
from langgraph.graph import StateGraph, START, END
import pandas as pd
import torch
from sentence_transformers import SentenceTransformer

from .state import AgenticConversionState
from .linguistic_agent import LinguisticAgent
from .retrieval_agent import RetrievalAgent
from .auditor_agent import AuditorAgent
from .fhir_agent import FHIRAgent
from .grounding import Grounding

class AgenticOrchestrator:
    def __init__(self, model: SentenceTransformer, namaste_df: pd.DataFrame, icd11_df: pd.DataFrame,
                 namaste_emb: torch.Tensor, icd11_emb: torch.Tensor):
        grounding = Grounding.from_dataframes(LinguisticAgent().normalize, namaste_df, icd11_df)
        self.linguistic_agent = LinguisticAgent(grounding)
        self.retrieval_agent = RetrievalAgent(model, namaste_df, icd11_df, namaste_emb, icd11_emb)
        self.auditor_agent = AuditorAgent()
        self.fhir_agent = FHIRAgent()

        # Build LangGraph StateGraph
        builder = StateGraph(AgenticConversionState)

        # Add Agent Nodes
        builder.add_node("linguistic_analysis", self.linguistic_agent.execute)
        builder.add_node("semantic_retrieval", self.retrieval_agent.execute)
        builder.add_node("clinical_auditing", self.auditor_agent.execute)
        builder.add_node("fhir_synthesis", self.fhir_agent.execute)

        # Wire Directed Edges
        builder.add_edge(START, "linguistic_analysis")
        # Not a medical term (name, gibberish...) -> stop here instead of forcing a match
        builder.add_conditional_edges(
            "linguistic_analysis",
            lambda st: "stop" if st.get("no_match") else "semantic_retrieval",
            {"stop": END, "semantic_retrieval": "semantic_retrieval"},
        )
        builder.add_edge("semantic_retrieval", "clinical_auditing")
        # Judge can send the pipeline back to retrieval once if confidence is too low
        builder.add_conditional_edges(
            "clinical_auditing",
            lambda st: "semantic_retrieval" if st.get("needs_retry") else "fhir_synthesis",
            {"semantic_retrieval": "semantic_retrieval", "fhir_synthesis": "fhir_synthesis"},
        )
        builder.add_edge("fhir_synthesis", END)

        # Compile LangGraph
        self.workflow = builder.compile()

    def run(self, raw_query: str, patient_id: Optional[str] = None) -> Dict[str, Any]:
        initial_state: AgenticConversionState = {
            "raw_query": raw_query,
            "patient_id": patient_id,
            "system_detected": "",
            "cleaned_tokens": "",
            "extracted_symptoms": [],
            "phonetic_query": "",
            "english_query": "",
            "expanded_queries": [],
            "term_check": "",
            "grounded_terms": [],
            "no_match": False,
            "no_match_reason": "",
            "retry_count": 0,
            "judge_verdicts": [],
            "needs_retry": False,
            "fhir_issues": [],
            "llm_used": False,
            "namaste_matches": [],
            "icd11_matches": [],
            "candidate_pairs": [],
            "selected_mapping": None,
            "clinical_justification": "",
            "confidence_score": 0.0,
            "confidence_tier": "",
            "linearization_type": "TM2",
            "validation_passed": False,
            "fhir_bundle": None,
            "audit_trail": [],
            "agent_status": "initialized",
            "error": None
        }

        # Execute LangGraph Multi-Agent Workflow
        final_state = self.workflow.invoke(initial_state)
        return final_state
