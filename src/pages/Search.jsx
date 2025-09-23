import React, { useState } from 'react';
import SearchBar from '../components/Search/SearchBar';

export default function Search() {
  const [results, setResults] = useState([]);
  const [searchType, setSearchType] = useState('namaste');

  const handleSearchResults = (searchResults) => {
    setResults(searchResults);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Search Medical Codes</h1>
        <p className="mt-1 text-sm text-gray-600">
          Search and discover NAMASTE and ICD-11 Traditional Medicine codes
        </p>
      </div>

      <div className="bg-white shadow-clinical rounded-lg p-6">
        <div className="mb-4">
          <label className="text-base font-medium text-gray-900">Search Type</label>
          <div className="mt-2 space-y-2">
            <div className="flex items-center">
              <input
                id="namaste"
                name="search-type"
                type="radio"
                checked={searchType === 'namaste'}
                onChange={() => setSearchType('namaste')}
                className="h-4 w-4 text-primary-600 border-gray-300 focus:ring-primary-500"
              />
              <label htmlFor="namaste" className="ml-3 text-sm font-medium text-gray-700">
                NAMASTE Codes
              </label>
            </div>
            <div className="flex items-center">
              <input
                id="icd"
                name="search-type"
                type="radio"
                checked={searchType === 'icd'}
                onChange={() => setSearchType('icd')}
                className="h-4 w-4 text-primary-600 border-gray-300 focus:ring-primary-500"
              />
              <label htmlFor="icd" className="ml-3 text-sm font-medium text-gray-700">
                ICD-11 TM2 Codes
              </label>
            </div>
          </div>
        </div>

        <SearchBar searchType={searchType} onResults={handleSearchResults} />
      </div>

      {results.length > 0 && (
        <div className="bg-white shadow-clinical rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
              Search Results
            </h3>
            <div className="space-y-4">
              {results.map((result, index) => (
                <div key={index} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className="text-lg font-medium text-gray-900">
                        {result.englishName || result.query}
                      </h4>
                      {result.sanskritName && (
                        <p className="mt-1 text-sm text-gray-600">
                          Sanskrit: {result.sanskritName}
                        </p>
                      )}
                      {result.code && (
                        <div className="mt-2">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-100 text-primary-800">
                            Code: {result.code}
                          </span>
                        </div>
                      )}
                      {result.category && (
                        <p className="mt-2 text-sm text-gray-500">
                          Category: {result.category}
                        </p>
                      )}
                      {result.mms && (
                        <p className="mt-2 text-sm text-gray-500">
                          ICD-11 MMS: {result.mms}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}