# index.py
"""
High-Performance FastAPI Semantic Mapping Service for SIH HealthCode Bridge
Uses Preprocessed Canonical Datasets and Precomputed Vector Embeddings for Instant Startup
"""

import os
import sys
import unicodedata
import torch
import pandas as pd
import uvicorn
from fastapi import FastAPI, Query
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer, util
from fastapi.middleware.cors import CORSMiddleware

# Ensure UTF-8 console output
if sys.stdout and sys.stdout.encoding != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

base_dir = os.path.dirname(os.path.abspath(__file__))

def normalize_text(text: str) -> str:
    """Strips Sanskrit/Tamil/Arabic diacritics and converts to clean phonetic English."""
    if not isinstance(text, str) or not text.strip():
        return ""
    replacements = {
        'ś': 'sh', 'ṣ': 'sh', 'Ś': 'Sh', 'Ṣ': 'Sh',
        'ḥ': 'h', 'Ḥ': 'H',
        'ṟ': 'r', 'ẕ': 'z', 'ṭ': 't', 'ḍ': 'd', 'ṇ': 'n',
        'ā': 'a', 'ī': 'i', 'ū': 'u', 'ṛ': 'ri', 'ḷ': 'l',
        '‘': '', '’': '', '`': '', '\'': '', '“': '', '”': '',
        '—': '-', '–': '-', '\xa0': ' '
    }
    for k, v in replacements.items():
        text = text.replace(k, v)
    nfkd = unicodedata.normalize('NFKD', text)
    cleaned = ''.join([c for c in nfkd if not unicodedata.combining(c)])
    return ' '.join(cleaned.split()).strip()

# -------------------- 1. Load Data --------------------
namaste_json = os.path.join(base_dir, 'canonical_namaste.json')
icd11_json = os.path.join(base_dir, 'canonical_icd11.json')

if os.path.exists(namaste_json) and os.path.exists(icd11_json):
    print("[+] Loading preprocessed canonical datasets...")
    namaste_data = pd.read_json(namaste_json)
    icd11_data = pd.read_json(icd11_json)
else:
    print("[!] Preprocessed files not found. Run preprocess.py first.")
    # Fallback to avoid complete failure
    siddha_df = pd.read_excel(os.path.join(base_dir, 'NATIONAL SIDDHA MORBIDITY CODES (3).xls'))
    unani_df = pd.read_excel(os.path.join(base_dir, 'NATIONAL UNANI MORBIDITY CODES.xls'))
    ayurveda_df = pd.read_excel(os.path.join(base_dir, 'NATIONAL AYURVEDA MORBIDITY CODES (1).xls'))
    namaste_data = pd.concat([siddha_df, unani_df, ayurveda_df], ignore_index=True)
    namaste_data['code'] = namaste_data.get('NAMC_CODE', '')
    namaste_data['name'] = namaste_data.get('NAMC_TERM', '')
    namaste_data['combined_text'] = namaste_data.apply(
        lambda r: f"{r.get('NAMC_CODE', '')} {r.get('NAMC_TERM', '')} {r.get('Short_definition', '')}", axis=1
    )
    icd11_data = pd.read_excel(os.path.join(base_dir, 'icd_with_synonyms_and_problems.xlsx')).dropna(subset=['Code'])
    icd11_data['code'] = icd11_data['Code']
    icd11_data['name'] = icd11_data['Name'].astype(str).str.lstrip('- ')
    icd11_data['combined_text'] = icd11_data.apply(
        lambda r: f"{r['code']} {r['name']} {r.get('Synonyms', '')}", axis=1
    )

# -------------------- 2. Load Model & Embeddings --------------------
print("[+] Initializing SentenceTransformer model ('all-MiniLM-L6-v2')...")
model = SentenceTransformer('all-MiniLM-L6-v2')

namaste_emb_file = os.path.join(base_dir, 'namaste_embeddings.pt')
icd11_emb_file = os.path.join(base_dir, 'icd11_embeddings.pt')

if os.path.exists(namaste_emb_file) and os.path.exists(icd11_emb_file):
    print("[+] Loading precomputed embeddings from cache (instant startup)...")
    # map_location keeps cached embeddings on the same device as the model (CPU/MPS/CUDA)
    namaste_embeddings = torch.load(namaste_emb_file, weights_only=True, map_location=model.device)
    icd11_embeddings = torch.load(icd11_emb_file, weights_only=True, map_location=model.device)
else:
    print("[*] Precomputed embeddings cache not found. Computing now...")
    namaste_embeddings = model.encode(namaste_data['combined_text'].tolist(), convert_to_tensor=True)
    icd11_embeddings = model.encode(icd11_data['combined_text'].tolist(), convert_to_tensor=True)

print(f"[✓] Service Ready! {len(namaste_data)} NAMASTE & {len(icd11_data)} ICD-11 records loaded.")

# -------------------- 3. FastAPI Setup --------------------
app = FastAPI(title="SIH HealthCode Bridge - NAMASTE to ICD-11 Semantic Mapping API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------- Response Schema --------------------
class SearchResult(BaseModel):
    NAMASTE_code: str
    NAMASTE_text: str
    closest_ICD11_code: str
    closest_ICD11_name: str
    closest_ICD11_synonyms: str 
    similarity_score: float

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "namaste_records": len(namaste_data),
        "icd11_records": len(icd11_data),
        "embedding_dimensions": namaste_embeddings.shape[1] if hasattr(namaste_embeddings, 'shape') else 384
    }

# -------------------- Search Endpoint --------------------
@app.get("/search", response_model=list[SearchResult])
def search_diseases(q: str = Query(..., description="Search query for a NAMASTE disease")):
    query_clean = q.strip()
    query_norm = normalize_text(query_clean)
    
    # 1. First check for exact NAMASTE code match (case-insensitive)
    code_matches = namaste_data[
        namaste_data['code'].astype(str).str.strip().str.upper() == query_clean.upper()
    ]
    
    results = []
    
    if not code_matches.empty:
        namaste_entry = code_matches.iloc[0]
        # Get its precomputed embedding
        namaste_idx = code_matches.index[0]
        namaste_emb = namaste_embeddings[namaste_idx]
        
        # Find best matching ICD-11 code
        icd_sim = util.cos_sim(namaste_emb, icd11_embeddings)[0]
        icd_best_idx = icd_sim.argmax().cpu().item()
        icd_entry = icd11_data.iloc[icd_best_idx]
        
        results.append(SearchResult(
            NAMASTE_code=str(namaste_entry.get('code', '') or ''),
            NAMASTE_text=str(namaste_entry.get('name', '') or ''),
            closest_ICD11_code=str(icd_entry.get('code', '') or ''),
            closest_ICD11_name=str(icd_entry.get('name', '') or ''),
            closest_ICD11_synonyms=str(icd_entry.get('synonyms', '') or ''),
            similarity_score=round(float(icd_sim[icd_best_idx].cpu()), 4)
        ))
        return results
        
    # 2. Semantic Search across NAMASTE records
    # Encode both original and normalized query
    q_emb = model.encode(f"{query_clean} {query_norm}", convert_to_tensor=True)
    sims = util.cos_sim(q_emb, namaste_embeddings)[0]
    
    # Get top 5 most similar NAMASTE entries
    top_indices = sims.topk(min(5, len(namaste_data))).indices.cpu().numpy()
    
    for idx in top_indices:
        namaste_entry = namaste_data.iloc[idx]
        namaste_emb = namaste_embeddings[idx]
        
        # Match each NAMASTE candidate to its closest ICD-11 counterpart
        icd_sim = util.cos_sim(namaste_emb, icd11_embeddings)[0]
        icd_best_idx = icd_sim.argmax().cpu().item()
        icd_entry = icd11_data.iloc[icd_best_idx]
        
        results.append(SearchResult(
            NAMASTE_code=str(namaste_entry.get('code', '') or ''),
            NAMASTE_text=str(namaste_entry.get('name', '') or ''),
            closest_ICD11_code=str(icd_entry.get('code', '') or ''),
            closest_ICD11_name=str(icd_entry.get('name', '') or ''),
            closest_ICD11_synonyms=str(icd_entry.get('synonyms', '') or ''),
            similarity_score=round(float(sims[idx].cpu()), 4)
        ))
        
    return results

# -------------------- Agentic (multi-agent + LLM judge) --------------------
from typing import Optional
from agents import AgenticOrchestrator
from agents.llm import llm_available, OLLAMA_MODEL

orchestrator = AgenticOrchestrator(model, namaste_data, icd11_data, namaste_embeddings, icd11_embeddings)

class ConvertRequest(BaseModel):
    query: str
    patient_id: Optional[str] = None

@app.get("/agentic/status")
def agentic_status():
    return {"llm_available": llm_available(force_check=True), "model": OLLAMA_MODEL}

@app.post("/agentic/convert")
def agentic_convert(req: ConvertRequest):
    """Runs the 4-agent pipeline: linguistic -> retrieval -> judge (may retry) -> FHIR."""
    return orchestrator.run(req.query.strip(), req.patient_id)

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8004)
