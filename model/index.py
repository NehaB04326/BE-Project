# backend.py
from fastapi import FastAPI, Query
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer, util
import pandas as pd
import uvicorn

# Load example NAMASTE and ICD11 data (replace with CSV loads)
import pandas as pd

# Paths to your NAMASTE Excel files
siddha_file = 'NATIONAL SIDDHA MORBIDITY CODES.xls'
unani_file = 'NATIONAL UNANI MORBIDITY CODES.xls'
ayurveda_file = 'NATIONAL AYURVEDA MORBIDITY CODES (1).xls'

# Load each Excel file into a separate DataFrame
siddha_df = pd.read_excel(siddha_file)
unani_df = pd.read_excel(unani_file)
ayurveda_df = pd.read_excel(ayurveda_file)

# Combine into one DataFrame
namaste_data = pd.concat([siddha_df, unani_df, ayurveda_df], ignore_index=True)

# Make sure all expected columns exist and handle missing columns if any
expected_columns = ['NAMC_CODE', 'NAMC_TERM', 'Short_definition', 'Long_definition']
for col in expected_columns:
    if col not in namaste_data.columns:
        namaste_data[col] = ""

# Create combined_text for embeddings
namaste_data['combined_text'] = namaste_data.apply(
    lambda r: f"{r['NAMC_CODE']} {r['NAMC_TERM']} {r['Short_definition']} {r['Long_definition']}", axis=1
)


icd11_data = pd.read_csv('icd_with_synonyms_and_problems.csv')

# Combine text for embeddings
namaste_data['combined_text'] = namaste_data.apply(
    lambda r: f"{r['NAMC_CODE']} {r['NAMC_TERM']} {r['Short_definition']} {r['Long_definition']}", axis=1)
icd11_data['combined_text'] = icd11_data.apply(
    lambda r: f"{r['Code']} {r['Name']} {r['Synonyms']}", axis=1)

# Load semantic embedding model
model = SentenceTransformer('all-MiniLM-L6-v2')

# Compute NAMASTE and ICD embeddings
namaste_embeddings = model.encode(namaste_data['combined_text'].tolist(), convert_to_tensor=True)
icd11_embeddings = model.encode(icd11_data['combined_text'].tolist(), convert_to_tensor=True)



from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

origins = [
    "http://localhost:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class SearchResult(BaseModel):
    NAMASTE_code: str
    NAMASTE_text: str
    closest_ICD11_code: str
    closest_ICD11_name: str
    similarity_score: float

@app.get("/search", response_model=list[SearchResult])
def search_diseases(q: str = Query(..., description="Search query for a NAMASTE disease")):
    # Embed query
    q_emb = model.encode(q, convert_to_tensor=True)

    # Compute similarity with NAMASTE terms
    sims = util.cos_sim(q_emb, namaste_embeddings)[0]
    top_indices = sims.topk(5).indices.cpu().numpy()

    results = []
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
            similarity_score=float(sims[idx].cpu())
        ))
    return results

if __name__ == "_main_":
    uvicorn.run(app, host="0.0.0.0",port=8000)