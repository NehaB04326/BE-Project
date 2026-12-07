"""
Agent 2: Semantic Discovery & Knowledge Retrieval Agent
Multi-query dense retrieval. Uses the original term, the transliterated term and the
LLM's English meaning / alternate phrasings (from Agent 1), keeps the best similarity
per NAMASTE concept, and offers the judge several ICD-11 options per concept.
If the judge asks for a retry, the search is widened.
"""

from datetime import datetime
from typing import List
import torch
import pandas as pd
from sentence_transformers import SentenceTransformer, util
from .state import AgenticConversionState

TOP_NAMASTE = 5
TOP_NAMASTE_RETRY = 10
ICD_PER_NAMASTE = 2


class RetrievalAgent:
    def __init__(self, model: SentenceTransformer, namaste_df: pd.DataFrame, icd11_df: pd.DataFrame,
                 namaste_emb: torch.Tensor, icd11_emb: torch.Tensor):
        self.agent_name = "Semantic_Retrieval_Agent"
        self.model = model
        self.namaste_df = namaste_df
        self.icd11_df = icd11_df
        self.namaste_emb = namaste_emb
        self.icd11_emb = icd11_emb

    def _pair(self, nam_idx: int, icd_idx: int, retrieval_score: float, icd_score: float,
              match_type: str, system_hint: str) -> dict:
        n = self.namaste_df.iloc[nam_idx]
        i = self.icd11_df.iloc[icd_idx]
        return {
            "namaste_code": str(n.get("code", "")),
            "namaste_name": str(n.get("name", "")),
            "namaste_system": str(n.get("system", system_hint)),
            "namaste_definition": str(n.get("definition", "") or ""),
            "icd11_code": str(i.get("code", "")),
            "icd11_name": str(i.get("name", "")),
            "icd11_synonyms": str(i.get("synonyms", "") or ""),
            "retrieval_score": round(retrieval_score, 4),   # query  -> NAMASTE
            "icd_score": round(icd_score, 4),               # NAMASTE -> ICD-11
            "similarity_score": round(retrieval_score, 4),
            "match_type": match_type,
        }

    def _queries(self, state: AgenticConversionState, retry: int) -> List[str]:
        raw = state.get("raw_query", "").strip()
        cleaned = state.get("cleaned_tokens") or raw
        qs = [f"{raw} {cleaned}".strip()]
        if state.get("english_query"):
            qs.append(state["english_query"])
        qs.extend(state.get("expanded_queries", []))
        if retry > 0:  # widen: also search each extracted symptom on its own
            qs.extend(state.get("extracted_symptoms", []))
        seen, out = set(), []
        for q in qs:
            k = q.lower()
            if q and k not in seen:
                seen.add(k)
                out.append(q)
        return out

    def execute(self, state: AgenticConversionState) -> AgenticConversionState:
        raw_query = state.get("raw_query", "").strip()
        retry = state.get("retry_count", 0)
        sys_hint = state.get("system_detected", "")
        candidate_pairs = []

        # 1. Exact NAMASTE code search
        exact_code = self.namaste_df[
            self.namaste_df['code'].astype(str).str.strip().str.upper() == raw_query.upper()
        ]

        if not exact_code.empty:
            idx = exact_code.index[0]
            icd_sims = util.cos_sim(self.namaste_emb[idx], self.icd11_emb)[0]
            for j in icd_sims.topk(ICD_PER_NAMASTE).indices.cpu().tolist():
                candidate_pairs.append(self._pair(
                    idx, j, 1.0, float(icd_sims[j].cpu()), "Exact_Code_Match", sys_hint))
            queries = [raw_query]
        else:
            # 2. Multi-query dense search; keep the best score per NAMASTE concept
            queries = self._queries(state, retry)
            q_emb = self.model.encode(queries, convert_to_tensor=True)
            sims = util.cos_sim(q_emb, self.namaste_emb)          # [n_queries, n_namaste]
            best = sims.max(dim=0).values
            k = min(TOP_NAMASTE_RETRY if retry else TOP_NAMASTE, len(self.namaste_df))
            for idx in best.topk(k).indices.cpu().tolist():
                icd_sims = util.cos_sim(self.namaste_emb[idx], self.icd11_emb)[0]
                for j in icd_sims.topk(ICD_PER_NAMASTE).indices.cpu().tolist():
                    candidate_pairs.append(self._pair(
                        idx, j, float(best[idx].cpu()), float(icd_sims[j].cpu()),
                        "Multi_Query_Dense_Match", sys_hint))

        audit = state.get("audit_trail", [])
        audit.append({
            "agent": self.agent_name,
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "decision": f"Searched with {len(queries)} query variant(s)"
                        f"{' (retry, widened search)' if retry else ''}; "
                        f"built {len(candidate_pairs)} NAMASTE→ICD-11 candidate pairs.",
            "queries": queries,
            "top_candidate": candidate_pairs[0] if candidate_pairs else None,
        })

        return {
            **state,
            "candidate_pairs": candidate_pairs,
            "audit_trail": audit,
            "agent_status": "semantic_retrieval_complete",
        }
