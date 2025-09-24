import React, { useState, useEffect } from 'react';
import { Search, Loader } from 'lucide-react';
import { namasteAPI, icdAPI } from '../../services/api';

export default function SearchBar({ onResults, searchType = 'namaste' }) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);

  useEffect(() => {
    const delayedSearch = setTimeout(() => {
      if (query.length >= 2) {
        handleSearch();
      } else {
        setSuggestions([]);
      }
    }, 300);

    return () => clearTimeout(delayedSearch);
  }, [query, searchType]);

  const handleSearch = async () => {
    setLoading(true);
    try {
      let response;
      if (searchType === 'namaste') {
        response = await namasteAPI.search(query);
        setSuggestions(response.data);
      } else if (searchType === 'icd') {
        response = await icdAPI.search(query);
        setSuggestions([response.data]);
      }
    } catch (error) {
      console.error('Search failed:', error);
      setSuggestions([]);
    }
    setLoading(false);
  };

  const handleSelectSuggestion = (suggestion) => {
    setQuery(suggestion.englishName || suggestion.query);
    setSuggestions([]);
    if (onResults) {
      onResults([suggestion]);
    }
  };

  return (
    <div className="relative">
      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
          {loading ? (
            <Loader className="h-5 w-5 text-gray-400 animate-spin" />
          ) : (
            <Search className="h-5 w-5 text-gray-400" />
          )}
        </div>
        <input
          type="text"
          className="block w-full rounded-md border-0 py-3 pl-10 pr-3 text-gray-900 ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-primary-600 sm:text-sm sm:leading-6"
          placeholder={`Search ${searchType === 'namaste' ? 'NAMASTE codes' : 'ICD-11 codes'}...`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {suggestions.length > 0 && (
        <div className="absolute z-10 mt-1 w-full bg-white shadow-clinical-lg max-h-60 rounded-md py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto focus:outline-none sm:text-sm">
          {suggestions.map((suggestion, index) => (
            <div
              key={index}
              className="cursor-pointer select-none relative py-2 pl-3 pr-9 hover:bg-gray-50"
              onClick={() => handleSelectSuggestion(suggestion)}
            >
              <div className="flex items-center">
                <span className="font-medium text-gray-900 truncate">
                  {suggestion.englishName || suggestion.query}
                </span>
              </div>
              {suggestion.code && (
                <span className="text-gray-500 text-sm">
                  Code: {suggestion.code}
                </span>
              )}
              {suggestion.sanskritName && (
                <div className="text-gray-500 text-sm">
                  Sanskrit: {suggestion.sanskritName}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}