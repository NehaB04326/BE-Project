"""
Agent 3: Clinical Judge (Reasoning & Verification)
Instead of trusting the top cosine score, the judge:
  1. shows the LLM every candidate NAMASTE -> ICD-11 pair and asks it to score each one
     (0-1) for true clinical equivalence, with a one-line reason;
  2. blends the LLM score with the embedding score (LLM 60% / vectors 40%);
  3. picks the best pair, assigns the tier and writes a real justification;
  4. if nothing is convincing, asks the graph to RETRY retrieval with a wider search (max 1 retry).
Falls back to the old rule-based logic when the LLM is unavailable.
"""

import re
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from .state import AgenticConversionState
from .llm import ask_json

MAX_RETRIES = 1
LLM_WEIGHT = 0.6
MAX_JUDGED = 8
STRICT_VETO = True   # judge says "none fit" -> cap confidence at Low

JUDGE_PROMPT = (
    "You are a strict clinical terminology judge for Indian traditional medicine (Ayurveda, Siddha, Unani) "
    "and WHO ICD-11. You are given a clinician's query and numbered candidate pairs "
    "(NAMASTE term -> ICD-11 entity). For EACH candidate decide whether the two terms and the query "
    "describe the same clinical condition. Be strict: related organ system is not enough. "
    'Reply ONLY with JSON: {"verdicts": [{"id": <number>, "score": <0.0-1.0>, "reason": "<one short sentence>"}], '
    '"best_id": <number or null>, "summary": "<2-3 sentence clinical justification for the best pair>"}. '
    "Match specificity: if the query is a general term and the ICD-11 entity is one specific subtype of it (for example query 'headache' vs 'Migraine'), or the reverse, score at most 0.6. Entries titled 'unspecified' or 'other specified' are the right match for a general query. "
    "Use best_id null if no candidate is clinically equivalent."
)

SINGLE_PROMPT = (
    "You are a strict clinical terminology judge for Ayurveda, Siddha, Unani and WHO ICD-11. "
    "Decide whether the NAMASTE term and the ICD-11 entity describe the same clinical condition as the clinician's query. "
    "Score guide: 0.9 = same condition; 0.6 = ICD-11 entity is broader or narrower but clearly the same condition family; "
    "0.3 = only the same organ system; 0.0 = unrelated. "
    "Match specificity: if the query is a general term and the ICD-11 entity is one specific subtype of it (for example query 'headache' vs 'Migraine'), or the reverse, score at most 0.6. Entries titled 'unspecified' or 'other specified' are the right match for a general query. "
    'Reply ONLY with JSON: {"score": <0.0-1.0>, "reason": "<one short sentence>"}.'
)


class AuditorAgent:
    def __init__(self):
        self.agent_name = "Clinical_Auditor_Agent"

    def determine_linearization(self, icd_title: str, icd_code: str) -> str:
        if "(TM2)" in icd_title or icd_code.startswith("TM") or icd_code.startswith("SD") \
                or icd_code.startswith("SK") or icd_code.startswith("SP") or icd_code.startswith("SM"):
            return "TM2"
        return "MMS"

    def rule_justification(self, nam_name, icd_name, sys, score, lin) -> str:
        desc = "strong diagnostic equivalence" if score >= 0.75 else "moderate semantic overlap"
        return (
            f"The candidate concept '{nam_name}' from the {sys} system shows {desc} with "
            f"WHO ICD-11 entity '{icd_name}' (similarity {score * 100:.1f}%) under the {lin} linearization. "
            f"Dual-coding is recommended for interoperability."
        )

    @staticmethod
    def _tier(score: float):
        if score >= 0.70:
            return "High Confidence", True
        if score >= 0.40:
            return "Medium Confidence", True
        return "Low Confidence (Clinical Review Recommended)", False

    def _llm_judge(self, state, candidates):
        lines = []
        for i, c in enumerate(candidates):
            lines.append(
                f"{i}. NAMASTE [{c['namaste_code']}] {c['namaste_name']} ({c['namaste_system']})"
                f"{' - ' + c['namaste_definition'][:160] if c.get('namaste_definition') else ''}"
                f"  ->  ICD-11 [{c['icd11_code']}] {c['icd11_name']}"
                f"{' | synonyms: ' + c['icd11_synonyms'][:120] if c.get('icd11_synonyms') else ''}"
            )
        user = (
            f"Query: {state.get('raw_query')}\n"
            f"English meaning: {state.get('english_query') or 'n/a'}\n"
            f"Symptoms: {', '.join(state.get('extracted_symptoms', []))}\n\n"
            "Candidates:\n" + "\n".join(lines)
        )
        out = ask_json(JUDGE_PROMPT, user, temperature=0.0, timeout=90)
        if not isinstance(out, dict) or not isinstance(out.get("verdicts"), list):
            return out
        # A small model often scores only a few of the candidates. Ask again, one candidate at a time, for the rest.
        scored = set()
        for v in out["verdicts"]:
            try:
                scored.add(int(v.get("id")))
            except Exception:
                pass
        missing = [i for i in range(len(candidates)) if i not in scored]
        if missing:
            with ThreadPoolExecutor(max_workers=4) as pool:
                extra = list(pool.map(lambda i: (i, self._judge_one(state, candidates[i])), missing))
            for i, r in extra:
                if isinstance(r, dict) and "score" in r:
                    out["verdicts"].append({"id": i, "score": r.get("score"), "reason": r.get("reason", "")})
        return out

    def _judge_one(self, state, c):
        user = (
            f"Query: {state.get('raw_query')}\n"
            f"English meaning (may be wrong): {state.get('english_query') or 'n/a'}\n"
            f"NAMASTE [{c['namaste_code']}] {c['namaste_name']} ({c['namaste_system']})"
            f"{' - ' + c['namaste_definition'][:160] if c.get('namaste_definition') else ''}\n"
            f"ICD-11 [{c['icd11_code']}] {c['icd11_name']}"
            f"{' | synonyms: ' + c['icd11_synonyms'][:120] if c.get('icd11_synonyms') else ''}"
        )
        return ask_json(SINGLE_PROMPT, user, temperature=0.0, timeout=60)

    def execute(self, state: AgenticConversionState) -> AgenticConversionState:
        candidates = state.get("candidate_pairs", [])[:MAX_JUDGED]
        retry = state.get("retry_count", 0)
        audit = state.get("audit_trail", [])

        if not candidates:
            return {
                **state, "selected_mapping": None, "confidence_score": 0.0, "confidence_tier": "None",
                "linearization_type": "MMS", "validation_passed": False, "needs_retry": False,
                "clinical_justification": "No matching traditional or ICD-11 morbidity entity could be validated.",
                "agent_status": "auditing_failed",
            }

        verdicts, mode = [], "rules"
        out = self._llm_judge(state, candidates)
        llm_summary, best = "", None

        if isinstance(out, dict) and isinstance(out.get("verdicts"), list):
            mode = "llm"
            by_id = {}
            for v in out["verdicts"]:
                try:
                    by_id[int(v.get("id"))] = (min(max(float(v.get("score", 0)), 0.0), 1.0), str(v.get("reason", "")))
                except Exception:
                    continue
            for i, c in enumerate(candidates):
                vec = (c["retrieval_score"] + c["icd_score"]) / 2 if c["match_type"] != "Exact_Code_Match" \
                    else c["icd_score"]
                if i in by_id:
                    llm_s, reason = by_id[i]
                    final = LLM_WEIGHT * llm_s + (1 - LLM_WEIGHT) * vec
                else:
                    llm_s, reason, final = None, "not judged", vec * 0.5
                verdicts.append({"id": i, "namaste_code": c["namaste_code"], "icd11_code": c["icd11_code"],
                                 "llm_score": llm_s, "vector_score": round(vec, 4),
                                 "final_score": round(final, 4), "reason": reason})
            best_i = max(range(len(verdicts)), key=lambda k: verdicts[k]["final_score"])
            # the LLM may veto: best_id null means "nothing is equivalent"
            llm_scores = [v["llm_score"] for v in verdicts if v["llm_score"] is not None]
            if STRICT_VETO and llm_scores and max(llm_scores) < 0.4:
                # every candidate was judged and none is close: that must show as Low confidence
                for v in verdicts:
                    v["final_score"] = round(min(v["final_score"], 0.39), 4)
                best_i = max(range(len(verdicts)), key=lambda k: verdicts[k]["final_score"])
            best = best_i
            llm_summary = str(out.get("summary", "")).strip()
        else:
            for i, c in enumerate(candidates):
                s = c["icd_score"] if c["match_type"] == "Exact_Code_Match" else c["retrieval_score"]
                verdicts.append({"id": i, "namaste_code": c["namaste_code"], "icd11_code": c["icd11_code"],
                                 "llm_score": None, "vector_score": round(s, 4),
                                 "final_score": round(s, 4), "reason": "rule-based (LLM offline)"})
            best = 0

        top = candidates[best]
        score = verdicts[best]["final_score"]
        sys = top.get("namaste_system") or state.get("system_detected", "Traditional Medicine")
        lin = self.determine_linearization(top["icd11_name"], top["icd11_code"])
        # Term could not be verified (AI model offline and word not in the data): never show High confidence
        unverified = state.get("term_check") == "unverified"
        if unverified:
            score = min(score, 0.39)
        # Ambiguity guard: if a different ICD-11 code scores almost the same as the winner, the pick is a coin flip.
        rivals = [v for i, v in enumerate(verdicts)
                  if i != best and v["final_score"] >= score - 0.05
                  and candidates[i]["icd11_code"] != top["icd11_code"]]
        ambiguous = bool(rivals)
        if ambiguous:
            score = min(score, 0.69)
        tier, passed = self._tier(score)
        # The small LLM's free-text summary can describe a different candidate than the one the blended
        # score picked, so explain the chosen pair with its OWN per-candidate reason instead.
        reason = (verdicts[best].get("reason") or "").strip().rstrip(".")
        cited = set(re.findall(r"\[([A-Z0-9.\-]+)\]", reason))
        # a small model sometimes pins a reason on the wrong candidate; if it cites a different code, don't show it
        if mode == "llm" and reason and reason != "not judged" and cited <= {top["icd11_code"], top["namaste_code"]}:
            justification = reason[0].upper() + reason[1:] + "."
        else:
            justification = self.rule_justification(top["namaste_name"], top["icd11_name"], sys, score, lin)

        if ambiguous:
            justification += " Several ICD-11 codes fit about equally well, so a clinician should choose."
        needs_retry = (not passed) and retry < MAX_RETRIES and not unverified
        audit.append({
            "agent": self.agent_name,
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "mode": mode,
            "decision": f"Judged {len(candidates)} candidates; best [{top['namaste_code']} -> {top['icd11_code']}] "
                        f"= {tier} ({score * 100:.1f}%) under {lin}."
                        + (" Other ICD-11 codes scored almost the same." if ambiguous else "")
                        + (" Confidence too low: requesting wider retrieval." if needs_retry else ""),
            "verdicts": verdicts,
            "clinical_rationale": justification,
        })

        return {
            **state,
            "selected_mapping": top,
            "confidence_score": round(score, 4),
            "confidence_tier": tier,
            "linearization_type": lin,
            "clinical_justification": justification,
            "validation_passed": passed,
            "judge_verdicts": verdicts,
            "needs_retry": needs_retry,
            "retry_count": retry + 1 if needs_retry else retry,
            "audit_trail": audit,
            "llm_used": state.get("llm_used", False) or mode == "llm",
            "agent_status": "retrying" if needs_retry else "auditing_complete",
        }
