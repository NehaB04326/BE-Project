import React, { useState } from 'react';
import { Shield, User, Save } from 'lucide-react';
import { consentAPI } from '../services/api';

export default function Consent() {
  const [patientId, setPatientId] = useState('');
  const [consentData, setConsentData] = useState({
    dataSharing: false,
    analytics: false,
    research: false,
    international: false,
  });
  const [saving, setSaving] = useState(false);
  const [saveResult, setSaveResult] = useState(null);

  const handleConsentChange = (field, value) => {
    setConsentData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSaveConsent = async () => {
    if (!patientId.trim()) {
      setSaveResult({ type: 'error', message: 'Patient ID is required' });
      return;
    }

    setSaving(true);
    try {
      const response = await consentAPI.store(patientId, consentData);
      setSaveResult({ 
        type: 'success', 
        message: response.data.message || 'Consent saved successfully' 
      });
    } catch (error) {
      setSaveResult({ 
        type: 'error', 
        message: error.response?.data?.message || 'Failed to save consent' 
      });
    }
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Patient Consent Management</h1>
        <p className="mt-1 text-sm text-gray-600">
          Manage patient consent for Traditional Medicine data usage and sharing
        </p>
      </div>

      <div className="bg-white shadow-clinical rounded-lg p-6">
        <div className="flex items-center mb-6">
          <Shield className="h-6 w-6 text-primary-600 mr-3" />
          <h3 className="text-lg font-medium text-gray-900">
            Data Consent Form
          </h3>
        </div>

        <div className="mb-6">
          <label htmlFor="patient-id" className="block text-sm font-medium text-gray-700">
            Patient ID (ABHA Number)
          </label>
          <div className="mt-1 relative rounded-md shadow-sm">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <User className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              id="patient-id"
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
              placeholder="Enter ABHA number or Patient ID"
            />
          </div>
        </div>

        <div className="space-y-6">
          <h4 className="text-md font-medium text-gray-900">Consent Preferences</h4>
          
          <div className="space-y-4">
            <div className="relative flex items-start">
              <div className="flex items-center h-5">
                <input
                  id="data-sharing"
                  type="checkbox"
                  checked={consentData.dataSharing}
                  onChange={(e) => handleConsentChange('dataSharing', e.target.checked)}
                  className="focus:ring-primary-500 h-4 w-4 text-primary-600 border-gray-300 rounded"
                />
              </div>
              <div className="ml-3 text-sm">
                <label htmlFor="data-sharing" className="font-medium text-gray-700">
                  Data Sharing with Healthcare Providers
                </label>
                <p className="text-gray-500">
                  Allow sharing of Traditional Medicine diagnoses and treatments with other healthcare providers for continuity of care.
                </p>
              </div>
            </div>

            <div className="relative flex items-start">
              <div className="flex items-center h-5">
                <input
                  id="analytics"
                  type="checkbox"
                  checked={consentData.analytics}
                  onChange={(e) => handleConsentChange('analytics', e.target.checked)}
                  className="focus:ring-primary-500 h-4 w-4 text-primary-600 border-gray-300 rounded"
                />
              </div>
              <div className="ml-3 text-sm">
                <label htmlFor="analytics" className="font-medium text-gray-700">
                  Anonymized Analytics
                </label>
                <p className="text-gray-500">
                  Allow use of anonymized data for healthcare analytics and improving Traditional Medicine practices.
                </p>
              </div>
            </div>

            <div className="relative flex items-start">
              <div className="flex items-center h-5">
                <input
                  id="research"
                  type="checkbox"
                  checked={consentData.research}
                  onChange={(e) => handleConsentChange('research', e.target.checked)}
                  className="focus:ring-primary-500 h-4 w-4 text-primary-600 border-gray-300 rounded"
                />
              </div>
              <div className="ml-3 text-sm">
                <label htmlFor="research" className="font-medium text-gray-700">
                  Medical Research
                </label>
                <p className="text-gray-500">
                  Consent to use anonymized data for Traditional Medicine research studies and clinical trials.
                </p>
              </div>
            </div>

            <div className="relative flex items-start">
              <div className="flex items-center h-5">
                <input
                  id="international"
                  type="checkbox"
                  checked={consentData.international}
                  onChange={(e) => handleConsentChange('international', e.target.checked)}
                  className="focus:ring-primary-500 h-4 w-4 text-primary-600 border-gray-300 rounded"
                />
              </div>
              <div className="ml-3 text-sm">
                <label htmlFor="international" className="font-medium text-gray-700">
                  International Data Sharing
                </label>
                <p className="text-gray-500">
                  Allow sharing anonymized data with WHO and international Traditional Medicine research organizations.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-gray-200">
          <button
            onClick={handleSaveConsent}
            disabled={saving}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50"
          >
            <Save className="h-4 w-4 mr-2" />
            {saving ? 'Saving...' : 'Save Consent'}
          </button>

          {saveResult && (
            <div className={`mt-4 p-4 rounded-md ${
              saveResult.type === 'success' ? 'bg-accent-50' : 'bg-red-50'
            }`}>
              <p className={`text-sm font-medium ${
                saveResult.type === 'success' ? 'text-accent-800' : 'text-red-800'
              }`}>
                {saveResult.message}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}