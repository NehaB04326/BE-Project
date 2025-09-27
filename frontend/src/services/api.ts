import axios from 'axios';

// Base API configuration
const API_BASE_URL = 'http://localhost:3002/api'; // Adjust this to your backend URL

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// API response types
export interface SearchResult {
  id?: string;
  code: string;
  title: string;
  type: string;
  synonyms: string[]; 
  createdAt?: string;
  updatedAt?: string;
}

export interface SearchResultNamaste {
  id?: string, 
  code: string, 
  sanskritName: string, 
  englishName: string, 
  synonyms: string
}

// export interface TranslationResult {
//   namasteCode: string;
//   icdMappings: {
//     code: string;
//     display: string;
//     confidence: number;
//   }[];
// }

export interface TranslationResult {
  NAMASTE_code: string;
  NAMASTE_text: string;
  closest_ICD11_code: string;
  closest_ICD11_name: string;
  closest_ICD11_synonyms: string[];
  similarity_score: number;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  action: string;
  userId?: string;
  details: string;
}

export interface ConsentResponse {
  patientId: string;
  status: string;
  timestamp: string;
}

// API Functions

// Search ICD-11 codes
export const searchICD = async (query: string): Promise<SearchResult[]> => {
  try {
    const response = await api.get(`/icd/search?q=${encodeURIComponent(query)}`);

    const rawData = response.data?.data; 

    //Normalize -> if object, wrap in array; if array, use it; else[]
    const results = Array.isArray(rawData) ? rawData : rawData ? [rawData] : [];

    return results ;
  } catch (error) {
    console.error('Error searching ICD codes:', error);
    throw error;
  }
};

// Search Namaste codes 
export const searchNamaste = async(query: string): Promise<SearchResultNamaste[]> => {
  try{
    const response = await api.get(`/namaste/search?q=${encodeURIComponent(query)}`)
    const rawData = response.data?.data; 

    const results = Array.isArray(rawData) ? rawData : rawData ? [rawData] : []; 
    return results; 
  }
  catch(e){
    console.error('Error searching Namaste codes: ', e); 
    throw e; 
  }
}

// Search NAMASTE valueset
export const expandValueset = async (query: string): Promise<SearchResult[]> => {
  try {
    const response = await api.get(`/valueset/$expand?filter=${encodeURIComponent(query)}`);
    return response.data.expansion?.contains || [];
  } catch (error) {
    console.error('Error expanding valueset:', error);
    throw error;
  }
};

// Upload NAMASTE CSV
export const uploadCSV = async (file: File): Promise<any> => {
  try {
    const formData = new FormData();
    formData.append('file', file);
    
    const response = await api.post(`${API_BASE_URL}/namaste/upload`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    return response.data;
  } catch (error) {
    console.error('Error uploading CSV:', error);
    throw error;
  }
};

// Translate NAMASTE to ICD-11
export const translateCode = async (q: string): Promise<TranslationResult[]> => {
  try {
    // ✅ Correct endpoint
    const response = await api.get(`/icd/mapping/search?q=${encodeURIComponent(q)}`); 
    
    const rawData = response?.data
    const resultsArray = Array.isArray(rawData) ? rawData : rawData ? [rawData] : [];

    console.log(resultsArray)

    // ✅ Normalize response
    const results: TranslationResult[] = resultsArray.flatMap((item: any) =>
      (item?.data || []).map((d: any) => ({
        NAMASTE_code: d?.namasteCode || "",
        NAMASTE_text: d?.namasteName || "",
        closest_ICD11_code: d?.icdCode || "",
        closest_ICD11_name: d?.title || "",
        closest_ICD11_synonyms: d?.synonyms || [],
        similarity_score: d?.similarity ?? 0,
      }))
    );

    const results1 : TranslationResult[] = resultsArray?.[0]?.data?.[0];

    console.log("Translation results:", results1);
    return results;
  } catch (error) {
    console.error("Error translating code:", error);
    throw error;
  }
};


// Submit FHIR Bundle
export const submitFHIRBundle = async (bundle: any): Promise<any> => {
  try {
    const response = await api.post('/fhir/Bundle', bundle);
    return response.data;
  } catch (error) {
    console.error('Error submitting FHIR bundle:', error);
    throw error;
  }
};

// Get audit logs
export const getAuditLogs = async (): Promise<AuditLog[]> => {
  try {
    const response = await api.get('/audit/logs');
    return response.data.logs || [];
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    throw error;
  }
};

// Submit consent
export const submitConsent = async (patientId: string, consent: boolean): Promise<ConsentResponse> => {
  try {
    const response = await api.post('/consent', { patientId, consent });
    return response.data;
  } catch (error) {
    console.error('Error submitting consent:', error);
    throw error;
  }
};

export default api;