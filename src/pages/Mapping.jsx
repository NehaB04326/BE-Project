import React, { useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { conceptMapAPI } from '../services/api';

export default function Mapping() {
  const [namasteCode, setNamasteCode] = useState('');
  const [mapping, setMapping] = useState(null);
  const [loading, setLoading] = useState(false);
  const [translation, setTranslation] = useState(null);

  const handleGetMapping = async () => {
    if (!namasteCode) return;
    
    setLoading(true);
    try {
      const response = await conceptMapAPI.getMapping(namasteCode);
      setMapping(response.data);
    } catch (error) {
      console.error('Mapping failed:', error);
      setMapping(null);
    }
    setLoading(false);
  };

  const handleTranslate = async () => {
    if (!namasteCode) return;
    
    setLoading(true);
    try {
      const response = await conceptMapAPI.translate(namasteCode);
      setTranslation(response.data);
    } catch (error) {
      console.error('Translation failed:', error);
      setTranslation(null);
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Code Mapping & Translation</h1>
        <p className="mt-1 text-sm text-gray-600">
          Map NAMASTE codes to ICD-11 TM2 equivalents and perform code translations
        </p>
      </div>

      <div className="bg-white shadow-clinical rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">
          Code Lookup & Mapping
        </h3>
        
        <div className="flex gap-4 mb-6">
          <div className="flex-1">
            <label htmlFor="namaste-code" className="block text-sm font-medium text-gray-700">
              NAMASTE Code
            </label>
            <input
              type="text"
              id="namaste-code"
              value={namasteCode}
              onChange={(e) => setNamasteCode(e.target.value)}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm"
              placeholder="Enter NAMASTE code (e.g., N1234)"
            />
          </div>
          <div className="flex items-end gap-2">
            <button
              onClick={handleGetMapping}
              disabled={!namasteCode || loading}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50"
            >
              <Search className="h-4 w-4 mr-2" />
              Get Mapping
            </button>
            <button
              onClick={handleTranslate}
              disabled={!namasteCode || loading}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-secondary-600 hover:bg-secondary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-secondary-500 disabled:opacity-50"
            >
              <ArrowRight className="h-4 w-4 mr-2" />
              Translate
            </button>
          </div>
        </div>

        {mapping && (
          <div className="border-t border-gray-200 pt-6">
            <h4 className="text-lg font-medium text-gray-900 mb-4">Mapping Results</h4>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-blue-50 rounded-lg p-4">
                <h5 className="font-medium text-blue-900 mb-2">NAMASTE Code</h5>
                <div className="text-sm text-blue-700">
                  <p><strong>Code:</strong> {mapping.namaste.code}</p>
                  <p><strong>English Name:</strong> {mapping.namaste.englishName}</p>
                  {mapping.namaste.sanskritName && (
                    <p><strong>Sanskrit Name:</strong> {mapping.namaste.sanskritName}</p>
                  )}
                </div>
              </div>
              <div className="bg-green-50 rounded-lg p-4">
                <h5 className="font-medium text-green-900 mb-2">ICD-11 Mapping</h5>
                <div className="text-sm text-green-700">
                  {mapping.icd11.map((icd, index) => (
                    <div key={index} className="mb-2">
                      <p><strong>System:</strong> {icd.system}</p>
                      <p><strong>Code:</strong> {icd.code}</p>
                      <p><strong>Display:</strong> {icd.display}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {translation && (
          <div className="border-t border-gray-200 pt-6 mt-6">
            <h4 className="text-lg font-medium text-gray-900 mb-4">Translation Results</h4>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <h5 className="font-medium text-gray-900 mb-2">Source (NAMASTE)</h5>
                  <p className="text-sm text-gray-700">
                    {translation.namaste.englishName} ({translation.namaste.code})
                  </p>
                </div>
                <div>
                  <h5 className="font-medium text-gray-900 mb-2">Target (ICD-11)</h5>
                  <p className="text-sm text-gray-700">
                    {translation.icd11.icd11 || 'No direct translation found'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}