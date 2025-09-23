import axios from 'axios';

const API_BASE_URL = 'http://localhost:5173/api'; // Adjust to your backend URL

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('abhaToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('abhaToken');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  introspect: (token) => apiClient.post('/auth/introspect', { token }),
};

// Health API
export const healthAPI = {
  check: () => apiClient.get('/health'),
};

// NAMASTE API
export const namasteAPI = {
  upload: (formData) => apiClient.post('/namaste/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  getByCode: (code) => apiClient.get(`/namaste/${code}`),
  search: (filter) => apiClient.get(`/valueset/$expand?filter=${encodeURIComponent(filter)}`),
};

// ICD API
export const icdAPI = {
  sync: () => apiClient.post('/icd/sync'),
  search: (query) => apiClient.get(`/icd/search?q=${encodeURIComponent(query)}`),
};

// ConceptMap API
export const conceptMapAPI = {
  getMapping: (namasteCode) => apiClient.get(`/conceptmap/${namasteCode}`),
  translate: (code) => apiClient.post('/translate', { code }),
};

// FHIR API
export const fhirAPI = {
  uploadBundle: (bundle) => apiClient.post('/fhir/Bundle', bundle),
};

// Consent API
export const consentAPI = {
  store: (patientId, consent) => apiClient.post('/consent', { patientId, consent }),
};

// Audit API
export const auditAPI = {
  getLogs: () => apiClient.get('/audit/logs'),
};

export default apiClient;