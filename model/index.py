# backend.py
from fastapi import FastAPI, Query
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer, util
import pandas as pd
import uvicorn
from fastapi.middleware.cors import CORSMiddleware


# -------------------- Load Data --------------------
siddha_file = 'NATIONAL SIDDHA MORBIDITY CODES (3).xls'
unani_file = 'NATIONAL UNANI MORBIDITY CODES.xls'
ayurveda_file = 'NATIONAL AYURVEDA MORBIDITY CODES (1).xls'

siddha_df = pd.read_excel(siddha_file)
unani_df = pd.read_excel(unani_file)
ayurveda_df = pd.read_excel(ayurveda_file)

namaste_data = pd.concat([siddha_df, unani_df, ayurveda_df], ignore_index=True)

expected_columns = ['NAMC_CODE', 'NAMC_TERM', 'Short_definition']
for col in expected_columns:
    if col not in namaste_data.columns:
        namaste_data[col] = ""

namaste_data['combined_text'] = namaste_data.apply(
    lambda r: f"{r['NAMC_CODE']} {r['NAMC_TERM']} {r['Short_definition']}", axis=1
)

icd11_data = pd.read_excel('icd_with_synonyms_and_problems.xlsx')
icd11_data = icd11_data.dropna(subset=['Code'])
icd11_data['combined_text'] = icd11_data.apply(
    lambda r: f"{r['Code']} {r['Name']} {r['Synonyms']}", axis=1
)

# -------------------- Load Model --------------------
model = SentenceTransformer('all-MiniLM-L6-v2')
namaste_embeddings = model.encode(namaste_data['combined_text'].tolist(), convert_to_tensor=True)
icd11_embeddings = model.encode(icd11_data['combined_text'].tolist(), convert_to_tensor=True)

# -------------------- FastAPI Setup --------------------
app = FastAPI()
origins = ["http://localhost:3000"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------- Response Model --------------------
class SearchResult(BaseModel):
    NAMASTE_code: str
    NAMASTE_text: str
    closest_ICD11_code: str
    closest_ICD11_name: str
    closest_ICD11_synonyms: str 
    similarity_score: float

# -------------------- Search Endpoint --------------------
@app.get("/search", response_model=list[SearchResult])
def search_diseases(q: str = Query(..., description="Search query for a NAMASTE disease")):
    # First check for exact NAMASTE code match
    exact_match = namaste_data[namaste_data['NAMC_CODE'].str.strip().str.upper() == q.strip().upper()]
    
    results = []

    if not exact_match.empty:
        # Only one result: exact match
        namaste_entry = exact_match.iloc[0]
        namaste_emb = model.encode(namaste_entry['combined_text'], convert_to_tensor=True)
        icd_sim = util.cos_sim(namaste_emb, icd11_embeddings)[0]
        icd_best_idx = icd_sim.argmax().cpu().item()
        icd_entry = icd11_data.iloc[icd_best_idx]

        results.append(SearchResult(
            NAMASTE_code=str(namaste_entry.get('NAMC_CODE', '') or ''),
            NAMASTE_text=str(namaste_entry.get('combined_text', '') or ''),
            closest_ICD11_code=str(icd_entry.get('Code', '') or ''),
            closest_ICD11_name=str(icd_entry.get('Name', '') or ''),
            closest_ICD11_synonyms=str(icd_entry.get('Synonyms', '') or ''),
            similarity_score=float(util.cos_sim(namaste_emb, namaste_emb)[0].cpu())  # 100% similarity with itself
        ))
    else:
        # Otherwise, semantic search for top 5 similar NAMASTE entries
        q_emb = model.encode(q, convert_to_tensor=True)
        sims = util.cos_sim(q_emb, namaste_embeddings)[0]
        top_indices = sims.topk(5).indices.cpu().numpy()

        for idx in top_indices:
            namaste_entry = namaste_data.iloc[idx]
            namaste_emb = namaste_embeddings[idx]
            icd_sim = util.cos_sim(namaste_emb, icd11_embeddings)[0]
            icd_best_idx = icd_sim.argmax().cpu().item()
            icd_entry = icd11_data.iloc[icd_best_idx]

            results.append(SearchResult(
                NAMASTE_code=str(namaste_entry.get('NAMC_CODE', '') or ''),
                NAMASTE_text=str(namaste_entry.get('combined_text', '') or ''),
                closest_ICD11_code=str(icd_entry.get('Code', '') or ''),
                closest_ICD11_name=str(icd_entry.get('Name', '') or ''),
                closest_ICD11_synonyms=str(icd_entry.get('Synonyms', '') or ''),
                similarity_score=float(sims[idx].cpu())
            ))

    return results

# -------------------- Run Server --------------------
if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8004)
