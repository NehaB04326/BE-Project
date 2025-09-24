import React from 'react';
import FileUploader from '../components/Upload/FileUploader';

export default function Upload() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Upload NAMASTE Data</h1>
        <p className="mt-1 text-sm text-gray-600">
          Import NAMASTE terminologies from CSV files to build the Traditional Medicine code system
        </p>
      </div>

      <FileUploader />

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h3 className="text-lg font-medium text-blue-900 mb-3">
          CSV File Requirements
        </h3>
        <div className="text-sm text-blue-700 space-y-2">
          <p><strong>Required columns:</strong></p>
          <ul className="list-disc list-inside ml-4 space-y-1">
            <li>code - Unique NAMASTE identifier</li>
            <li>englishName - English terminology</li>
            <li>sanskritName - Sanskrit terminology (optional)</li>
            <li>category - Medical category classification</li>
            <li>system - Ayurveda/Siddha/Unani system identifier</li>
          </ul>
          <p className="mt-3">
            <strong>File format:</strong> UTF-8 encoded CSV with headers
          </p>
          <p>
            <strong>Maximum file size:</strong> 10 MB
          </p>
        </div>
      </div>
    </div>
  );
}