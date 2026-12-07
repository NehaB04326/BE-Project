"""
Agent 2: Semantic Discovery & Knowledge Retrieval Agent
Executes dense vector search across precomputed embeddings,
pairs NAMASTE morbidity concepts with WHO ICD-11 entities,
and retrieves semantic neighbors using Cosine Similarity.
"""

from datetime import datetime
import torch
import pandas as pd
from sentence_transformers import SentenceTransformer, util
from .state import AgenticConversionState

class RetrievalAgent:
    def __init__(self, model: SentenceTransformer, namaste_df: pd.DataFrame, icd11_df: pd.DataFrame,
                 namaste_emb: torch.Tensor, icd11_emb: torch.Tensor):
        self.agent_name = "Semantic_Retrieval_Agent"
        self.model = model
        self.namaste_df = namaste_df
        self.icd11_df = icd11_df
        self.namaste_emb = namaste_emb
        self.icd11_emb = icd11_emb

    def execute(self, state: AgenticConversionState) -> AgenticConversionState:
        query_text = state.get("cleaned_tokens") or state.get("raw_query", "")
        raw_query = state.get("raw_query", "").strip()

        candidate_pairs = []

        # 1. Exact NAMASTE code search
        exact_code = self.namaste_df[
            self.namaste_df['code'].astype(str).str.strip().str.upper() == raw_query.upper()
        ]

        if not exact_code.empty:
            idx = exact_code.index[0]
            namaste_entry = exact_code.iloc[0]
            nam_emb = self.namaste_emb[idx]

            # Find closest ICD-11 entity
            icd_sims = util.cos_sim(nam_emb, self.icd11_emb)[0]
            best_icd_idx = icd_sims.argmax().cpu().item()
            icd_entry = self.icd11_df.iloc[best_icd_idx]

            candidate_pairs.append({
                "namaste_code": str(namaste_entry.get('code', '')),
                "namaste_name": str(namaste_entry.get('name', '')),
                "namaste_system": str(namaste_entry.get('system', state.get('system_detected', ''))),
                "icd11_code": str(icd_entry.get('code', '')),
                "icd11_name": str(icd_entry.get('name', '')),
                "icd11_synonyms": str(icd_entry.get('synonyms', '')),
                "similarity_score": round(float(icd_sims[best_icd_idx].cpu()), 4),
                "match_type": "Exact_Code_Match"
            })
        else:
            # 2. Dense Semantic Search across 4,442 concepts
            q_emb = self.model.encode(f"{raw_query} {query_text}", convert_to_tensor=True)
            nam_sims = util.cos_sim(q_emb, self.namaste_emb)[0]

            top_k = min(5, len(self.namaste_df))
            top_indices = nam_sims.topk(top_k).indices.cpu().numpy()

            for idx in top_indices:
                nam_entry = self.namaste_df.iloc[idx]
                nam_emb = self.namaste_emb[idx]

                # Match candidate to nearest ICD-11
                icd_sims = util.cos_sim(nam_emb, self.icd11_emb)[0]
                best_icd_idx = icd_sims.argmax().cpu().item()
                icd_entry = self.icd11_df.iloc[best_icd_idx]

                sim_val = float(nam_sims[idx].cpu())
                candidate_pairs.append({
                    "namaste_code": str(nam_entry.get('code', '')),
                    "namaste_name": str(nam_entry.get('name', '')),
                    "namaste_system": str(nam_entry.get('system', state.get('system_detected', ''))),
                    "icd11_code": str(icd_entry.get('code', '')),
                    "icd11_name": str(icd_entry.get('name', '')),
                    "icd11_synonyms": str(icd_entry.get('synonyms', '')),
                    "similarity_score": round(sim_val, 4),
                    "match_type": "Dense_Vector_Cosine_Match"
                })

        timestamp = datetime.utcnow().isoformat() + "Z"
        step_log = {
            "agent": self.agent_name,
            "timestamp": timestamp,
            "decision": f"Discovered {len(candidate_pairs)} candidate cross-mappings using dense vector space embeddings.",
            "top_candidate": candidate_pairs[0] if candidate_pairs else None
        }

        audit = state.get("audit_trail", [])
        audit.append(step_log)

        return {
            **state,
            "candidate_pairs": candidate_pairs,
            "audit_trail": audit,
            "agent_status": "semantic_retrieval_complete"
        }
