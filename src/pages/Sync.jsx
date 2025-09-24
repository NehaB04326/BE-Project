import React, { useState } from 'react';
import { Database, RefreshCw, CheckCircle, AlertCircle } from 'lucide-react';
import { icdAPI } from '../services/api';

export default function Sync() {
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState(null);
  const [lastSync, setLastSync] = useState('2025-01-09 14:30:00'); // Mock last sync time

  const handleSync = async () => {
    setSyncing(true);
    setSyncResult(null);

    try {
      const response = await icdAPI.sync();
      setSyncResult({
        type: 'success',
        message: response.data.message || 'ICD-11 data synchronized successfully',
      });
      setLastSync(new Date().toLocaleString('en-IN'));
    } catch (error) {
      setSyncResult({
        type: 'error',
        message: error.response?.data?.error || 'Synchronization failed',
      });
    }

    setSyncing(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">ICD-11 Data Synchronization</h1>
        <p className="mt-1 text-sm text-gray-600">
          Synchronize with WHO ICD-11 API to fetch latest Traditional Medicine Module 2 (TM2) codes
        </p>
      </div>

      <div className="bg-white shadow-clinical rounded-lg p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center">
            <Database className="h-6 w-6 text-primary-600 mr-3" />
            <h3 className="text-lg font-medium text-gray-900">
              WHO ICD-11 Synchronization
            </h3>
          </div>
          
          <button
            onClick={handleSync}
            disabled={syncing}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Start Sync'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <div className="bg-blue-50 rounded-lg p-4">
            <h4 className="text-sm font-medium text-blue-900 mb-2">TM2 Categories</h4>
            <p className="text-2xl font-bold text-blue-700">529</p>
            <p className="text-sm text-blue-600">Disorder categories</p>
          </div>
          <div className="bg-green-50 rounded-lg p-4">
            <h4 className="text-sm font-medium text-green-900 mb-2">Pattern Codes</h4>
            <p className="text-2xl font-bold text-green-700">196</p>
            <p className="text-sm text-green-600">Pattern codes</p>
          </div>
          <div className="bg-purple-50 rounded-lg p-4">
            <h4 className="text-sm font-medium text-purple-900 mb-2">Last Sync</h4>
            <p className="text-sm font-bold text-purple-700">{lastSync}</p>
            <p className="text-sm text-purple-600">IST</p>
          </div>
        </div>

        {syncResult && (
          <div className={`mb-6 p-4 rounded-md ${
            syncResult.type === 'success' ? 'bg-accent-50' : 'bg-red-50'
          }`}>
            <div className="flex">
              <div className="flex-shrink-0">
                {syncResult.type === 'success' ? (
                  <CheckCircle className="h-5 w-5 text-accent-400" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-red-400" />
                )}
              </div>
              <div className="ml-3">
                <p className={`text-sm font-medium ${
                  syncResult.type === 'success' ? 'text-accent-800' : 'text-red-800'
                }`}>
                  {syncResult.message}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="border-t border-gray-200 pt-6">
          <h4 className="text-md font-medium text-gray-900 mb-4">Synchronization Process</h4>
          <div className="space-y-3 text-sm text-gray-600">
            <div className="flex items-start">
              <div className="flex-shrink-0 w-6 h-6 bg-primary-100 rounded-full flex items-center justify-center mr-3 mt-0.5">
                <span className="text-primary-600 font-medium text-xs">1</span>
              </div>
              <div>
                <p className="font-medium text-gray-900">Authenticate with WHO ICD-API</p>
                <p>Obtain OAuth 2.0 token for secure API access</p>
              </div>
            </div>
            <div className="flex items-start">
              <div className="flex-shrink-0 w-6 h-6 bg-primary-100 rounded-full flex items-center justify-center mr-3 mt-0.5">
                <span className="text-primary-600 font-medium text-xs">2</span>
              </div>
              <div>
                <p className="font-medium text-gray-900">Fetch TM2 Entity Updates</p>
                <p>Download latest Traditional Medicine Module 2 codes and categories</p>
              </div>
            </div>
            <div className="flex items-start">
              <div className="flex-shrink-0 w-6 h-6 bg-primary-100 rounded-full flex items-center justify-center mr-3 mt-0.5">
                <span className="text-primary-600 font-medium text-xs">3</span>
              </div>
              <div>
                <p className="font-medium text-gray-900">Update Local Database</p>
                <p>Merge new codes with existing NAMASTE mappings</p>
              </div>
            </div>
            <div className="flex items-start">
              <div className="flex-shrink-0 w-6 h-6 bg-primary-100 rounded-full flex items-center justify-center mr-3 mt-0.5">
                <span className="text-primary-600 font-medium text-xs">4</span>
              </div>
              <div>
                <p className="font-medium text-gray-900">Generate ConceptMaps</p>
                <p>Create FHIR-compliant mappings between code systems</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-6">
        <h3 className="text-lg font-medium text-indigo-900 mb-3">
          WHO ICD-11 Integration
        </h3>
        <div className="text-sm text-indigo-700 space-y-2">
          <p>
            This synchronization connects with the WHO's official ICD-11 API to ensure 
            your EMR system has the latest Traditional Medicine Module 2 (TM2) terminologies 
            and maintains compliance with international coding standards.
          </p>
          <div className="mt-4">
            <p><strong>Features:</strong></p>
            <ul className="list-disc list-inside ml-4 space-y-1">
              <li>Automated fetching of TM2 disorder categories</li>
              <li>Pattern code synchronization for diagnostic patterns</li>
              <li>Biomedicine code integration for dual-coding</li>
              <li>FHIR R4 ConceptMap generation</li>
              <li>Version control and change tracking</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}