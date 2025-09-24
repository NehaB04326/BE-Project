import React, { useState } from 'react';
import { Upload, FileText, CheckCircle } from 'lucide-react';
import { fhirAPI } from '../services/api';

export default function Bundles() {
  const [bundleText, setBundleText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);

  const sampleBundle = {
    resourceType: "Bundle",
    id: "example-bundle",
    type: "collection",
    entry: [
      {
        resource: {
          resourceType: "Condition",
          id: "example-condition",
          code: {
            coding: [
              {
                system: "http://namaste.gov.in/codes",
                code: "N1234",
                display: "Vata Dosha Imbalance"
              },
              {
                system: "http://id.who.int/icd/entity",
                code: "TM21.0",
                display: "Disorders of wind humour"
              }
            ]
          },
          subject: {
            reference: "Patient/example-patient"
          }
        }
      }
    ]
  };

  const handleUploadBundle = async () => {
    if (!bundleText.trim()) return;

    setUploading(true);
    try {
      const bundle = JSON.parse(bundleText);
      const response = await fhirAPI.uploadBundle(bundle);
      setUploadResult({ 
        type: 'success', 
        message: response.data.outcome || 'Bundle uploaded successfully' 
      });
    } catch (error) {
      setUploadResult({ 
        type: 'error', 
        message: error.message || 'Failed to upload bundle' 
      });
    }
    setUploading(false);
  };

  const loadSampleBundle = () => {
    setBundleText(JSON.stringify(sampleBundle, null, 2));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">FHIR Bundle Processing</h1>
        <p className="mt-1 text-sm text-gray-600">
          Upload and process FHIR R4 Bundles containing Traditional Medicine codes
        </p>
      </div>

      <div className="bg-white shadow-clinical rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-medium text-gray-900">
            FHIR Bundle Upload
          </h3>
          <button
            onClick={loadSampleBundle}
            className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
          >
            <FileText className="h-4 w-4 mr-2" />
            Load Sample
          </button>
        </div>

        <div className="mb-4">
          <label htmlFor="bundle-text" className="block text-sm font-medium text-gray-700">
            FHIR Bundle JSON
          </label>
          <textarea
            id="bundle-text"
            rows={15}
            value={bundleText}
            onChange={(e) => setBundleText(e.target.value)}
            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm font-mono"
            placeholder="Paste your FHIR Bundle JSON here..."
          />
        </div>

        <button
          onClick={handleUploadBundle}
          disabled={!bundleText.trim() || uploading}
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50"
        >
          <Upload className="h-4 w-4 mr-2" />
          {uploading ? 'Processing...' : 'Upload Bundle'}
        </button>

        {uploadResult && (
          <div className={`mt-4 p-4 rounded-md ${
            uploadResult.type === 'success' ? 'bg-accent-50' : 'bg-red-50'
          }`}>
            <div className="flex">
              <div className="flex-shrink-0">
                <CheckCircle className={`h-5 w-5 ${
                  uploadResult.type === 'success' ? 'text-accent-400' : 'text-red-400'
                }`} />
              </div>
              <div className="ml-3">
                <p className={`text-sm font-medium ${
                  uploadResult.type === 'success' ? 'text-accent-800' : 'text-red-800'
                }`}>
                  {uploadResult.message}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h3 className="text-lg font-medium text-blue-900 mb-3">
          FHIR R4 Bundle Requirements
        </h3>
        <div className="text-sm text-blue-700 space-y-2">
          <p><strong>Supported Resources:</strong></p>
          <ul className="list-disc list-inside ml-4 space-y-1">
            <li>Condition - Medical conditions with NAMASTE and ICD-11 codes</li>
            <li>Patient - Patient demographics and identifiers</li>
            <li>Encounter - Clinical encounters and episodes</li>
            <li>Observation - Clinical observations and measurements</li>
          </ul>
          <p className="mt-3">
            <strong>Code Systems:</strong> NAMASTE (http://namaste.gov.in/codes), ICD-11 (http://id.who.int/icd/entity)
          </p>
        </div>
      </div>
    </div>
  );
}