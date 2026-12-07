"""
Dataset Preprocessing and Vector Embedding Generation for SIH HealthCode Bridge
Processes AYUSH (Ayurveda, Siddha, Unani) and ICD-11 datasets into canonical format
and precomputes vector embeddings using SentenceTransformers.
"""

import os
import sys
import unicodedata
import pandas as pd
import torch
from sentence_transformers import SentenceTransformer

# Ensure UTF-8 output encoding
if sys.stdout and sys.stdout.encoding != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

def normalize_text(text: str) -> str:
    """
    Strips Sanskrit / Tamil / Arabic diacritical marks (IAST)
    and converts to clean phonetic English while preserving keywords.
    """
    if not isinstance(text, str) or not text.strip():
        return ""
    
    # Common transliteration mappings for IAST and medical terms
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

def clean_clean_val(val) -> str:
    """Return clean string, empty if null, NaN, or '-'."""
    if pd.isna(val) or val is None:
        return ""
    s = str(val).strip()
    if s in ['-', '--', '---', 'nan', 'NaN', 'None', 'null', 'N/A']:
        return ""
    return s

def process_ayurveda(file_path: str) -> list[dict]:
    if not os.path.exists(file_path):
        print(f"[!] Warning: {file_path} not found.")
        return []
    
    df = pd.read_excel(file_path)
    records = []
    # Known meta/header codes to filter out
    meta_codes = {'AYU', 'DIS', 'A', 'AA', 'AAA'}
    
    for _, row in df.iterrows():
        code = clean_clean_val(row.get('NAMC_CODE'))
        if not code or code.upper() in meta_codes:
            continue
            
        term = clean_clean_val(row.get('NAMC_TERM'))
        devanagari = clean_clean_val(row.get('NAMC_term_DEVANAGARI'))
        eng_name = clean_clean_val(row.get('Name English'))
        short_def = clean_clean_val(row.get('Short_definition'))
        long_def = clean_clean_val(row.get('Long_definition'))
        
        # Primary display name priority: English Name -> Term -> Devanagari
        primary_name = eng_name or term or devanagari
        definition = short_def or long_def or eng_name
        
        norm_term = normalize_text(term)
        norm_eng = normalize_text(eng_name)
        
        combined_text = f"Ayurveda {code} {primary_name} {term} {norm_term} {devanagari} {eng_name} {definition}".strip()
        
        records.append({
            'system': 'Ayurveda',
            'code': code,
            'name': primary_name,
            'original_term': term,
            'vernacular': devanagari,
            'english_name': eng_name,
            'definition': definition,
            'synonyms': [t for t in [term, norm_term, devanagari, eng_name] if t and t != primary_name],
            'combined_text': combined_text
        })
    print(f"[+] Processed {len(records)} Ayurveda records.")
    return records

def process_siddha(file_path: str) -> list[dict]:
    if not os.path.exists(file_path):
        print(f"[!] Warning: {file_path} not found.")
        return []
        
    df = pd.read_excel(file_path)
    records = []
    meta_codes = {'SID', 'DIS', 'A', 'AA', 'AAA', 'AAB', 'AAC'}
    
    for _, row in df.iterrows():
        code = clean_clean_val(row.get('NAMC_CODE'))
        if not code or code.upper() in meta_codes:
            continue
            
        term = clean_clean_val(row.get('NAMC_TERM'))
        tamil = clean_clean_val(row.get('Tamil_term'))
        short_def = clean_clean_val(row.get('Short_definition'))
        long_def = clean_clean_val(row.get('Long_definition'))
        
        # Primary display: Term -> Tamil -> Short Def
        primary_name = term or short_def or tamil
        definition = short_def or long_def
        norm_term = normalize_text(term)
        
        combined_text = f"Siddha {code} {primary_name} {tamil} {norm_term} {definition}".strip()
        
        records.append({
            'system': 'Siddha',
            'code': code,
            'name': primary_name,
            'original_term': term,
            'vernacular': tamil,
            'english_name': short_def,
            'definition': definition,
            'synonyms': [t for t in [norm_term, tamil, short_def] if t and t != primary_name],
            'combined_text': combined_text
        })
    print(f"[+] Processed {len(records)} Siddha records.")
    return records

def process_unani(file_path: str) -> list[dict]:
    if not os.path.exists(file_path):
        print(f"[!] Warning: {file_path} not found.")
        return []
        
    df = pd.read_excel(file_path)
    records = []
    meta_codes = {'UM', 'UM-DIS', 'A', 'DIS'}
    
    for _, row in df.iterrows():
        code = clean_clean_val(row.get('NAMC_CODE'))
        if not code or code.upper() in meta_codes:
            continue
            
        term = clean_clean_val(row.get('NAMC_TERM'))
        arabic = clean_clean_val(row.get('Arabic_term'))
        short_def = clean_clean_val(row.get('Short_definition'))
        long_def = clean_clean_val(row.get('Long_definition'))
        
        primary_name = term or short_def or arabic
        definition = short_def or long_def
        norm_term = normalize_text(term)
        
        combined_text = f"Unani {code} {primary_name} {arabic} {norm_term} {definition}".strip()
        
        records.append({
            'system': 'Unani',
            'code': code,
            'name': primary_name,
            'original_term': term,
            'vernacular': arabic,
            'english_name': short_def,
            'definition': definition,
            'synonyms': [t for t in [norm_term, arabic, short_def] if t and t != primary_name],
            'combined_text': combined_text
        })
    print(f"[+] Processed {len(records)} Unani records.")
    return records

def process_icd11(file_path: str) -> list[dict]:
    if not os.path.exists(file_path):
        print(f"[!] Warning: {file_path} not found.")
        return []
        
    df = pd.read_excel(file_path)
    records = []
    
    for _, row in df.iterrows():
        code = clean_clean_val(row.get('Code'))
        if not code:
            continue
            
        raw_name = clean_clean_val(row.get('Name'))
        # Strip table-of-content indentation dashes like "- - - - "
        clean_name = raw_name.lstrip('- ').strip()
        
        raw_syn = clean_clean_val(row.get('Synonyms'))
        problem = clean_clean_val(row.get('Problem'))
        
        # Parse synonyms and strip diacritics
        norm_syn = normalize_text(raw_syn)
        
        # Combine clean name, original synonyms, and normalized phonetic synonyms
        combined_text = f"{code} {clean_name} {raw_syn} {norm_syn}".strip()
        
        records.append({
            'code': code,
            'name': clean_name,
            'raw_name': raw_name,
            'synonyms': raw_syn,
            'normalized_synonyms': norm_syn,
            'problem': problem,
            'combined_text': combined_text
        })
    print(f"[+] Processed {len(records)} clean ICD-11 records (filtered out invalid rows).")
    return records

def main():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    ayurveda_path = os.path.join(base_dir, 'NATIONAL AYURVEDA MORBIDITY CODES (1).xls')
    siddha_path = os.path.join(base_dir, 'NATIONAL SIDDHA MORBIDITY CODES (3).xls')
    unani_path = os.path.join(base_dir, 'NATIONAL UNANI MORBIDITY CODES.xls')
    icd11_path = os.path.join(base_dir, 'icd_with_synonyms_and_problems.xlsx')
    
    print("=" * 60)
    print("Starting SIH HealthCode Bridge Dataset Preprocessing...")
    print("=" * 60)
    
    # 1. Process all branches
    ayu_records = process_ayurveda(ayurveda_path)
    sid_records = process_siddha(siddha_path)
    una_records = process_unani(unani_path)
    
    all_namaste = ayu_records + sid_records + una_records
    namaste_df = pd.DataFrame(all_namaste)
    
    icd11_records = process_icd11(icd11_path)
    icd11_df = pd.DataFrame(icd11_records)
    
    # 2. Save Canonical Datasets (JSON and Excel)
    namaste_json_path = os.path.join(base_dir, 'canonical_namaste.json')
    icd11_json_path = os.path.join(base_dir, 'canonical_icd11.json')
    namaste_df.to_json(namaste_json_path, orient='records', indent=2, force_ascii=False)
    icd11_df.to_json(icd11_json_path, orient='records', indent=2, force_ascii=False)
    print(f"[+] Saved canonical NAMASTE dataset ({len(namaste_df)} records) -> {namaste_json_path}")
    print(f"[+] Saved canonical ICD-11 dataset ({len(icd11_df)} records) -> {icd11_json_path}")
    
    # Also save an upload-ready CSV for Backend / Prisma upload
    upload_csv_path = os.path.join(base_dir, 'namaste_upload_ready.csv')
    export_df = pd.DataFrame({
        'Code': namaste_df['code'],
        'sanskrit_name': namaste_df['name'],
        'tamil_name': namaste_df['vernacular'],
        'preferred_term': namaste_df['english_name']
    })
    export_df.to_csv(upload_csv_path, index=False, encoding='utf-8')
    print(f"[+] Saved upload-ready CSV for database ingestion -> {upload_csv_path}")
    
    # 3. Precompute and Cache Vector Embeddings
    print("\nPrecomputing Sentence Embeddings using 'all-MiniLM-L6-v2'...")
    model = SentenceTransformer('all-MiniLM-L6-v2')
    
    namaste_texts = namaste_df['combined_text'].tolist()
    icd11_texts = icd11_df['combined_text'].tolist()
    
    print(f"[*] Encoding {len(namaste_texts)} NAMASTE entries...")
    namaste_embeddings = model.encode(namaste_texts, convert_to_tensor=True, show_progress_bar=True)
    
    print(f"[*] Encoding {len(icd11_texts)} ICD-11 entries...")
    icd11_embeddings = model.encode(icd11_texts, convert_to_tensor=True, show_progress_bar=True)
    
    # Save embeddings to disk
    namaste_emb_path = os.path.join(base_dir, 'namaste_embeddings.pt')
    icd11_emb_path = os.path.join(base_dir, 'icd11_embeddings.pt')
    
    torch.save(namaste_embeddings, namaste_emb_path)
    torch.save(icd11_embeddings, icd11_emb_path)
    
    print(f"[+] Embeddings successfully cached -> {namaste_emb_path} & {icd11_emb_path}")
    print("\nPreprocessing complete! Fast startup and high-accuracy semantic search enabled.")

if __name__ == '__main__':
    main()
