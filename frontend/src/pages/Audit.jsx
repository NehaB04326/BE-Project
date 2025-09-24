import React, { useState, useEffect } from 'react';
import { Activity, Calendar, User, Search } from 'lucide-react';
import { auditAPI } from '../services/api';

export default function Audit() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchAuditLogs();
  }, []);

  const fetchAuditLogs = async () => {
    setLoading(true);
    try {
      const response = await auditAPI.getLogs();
      setLogs(response.data || []);
    } catch (error) {
      console.error('Failed to fetch audit logs:', error);
      setLogs([]);
    }
    setLoading(false);
  };

  const filteredLogs = logs.filter(log => 
    log.action?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.user?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Audit Logs</h1>
        <p className="mt-1 text-sm text-gray-600">
          System activity logs for compliance and security monitoring
        </p>
      </div>

      <div className="bg-white shadow-clinical rounded-lg p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center">
            <Activity className="h-6 w-6 text-primary-600 mr-3" />
            <h3 className="text-lg font-medium text-gray-900">
              System Activity Log
            </h3>
          </div>
          
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              placeholder="Search logs..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
          </div>
        ) : (
          <div className="overflow-hidden">
            <div className="flow-root">
              <ul className="-mb-8">
                {filteredLogs.length === 0 ? (
                  <li className="text-center py-8 text-gray-500">
                    No audit logs found
                  </li>
                ) : (
                  filteredLogs.map((log, logIdx) => (
                    <li key={log.id || logIdx}>
                      <div className="relative pb-8">
                        {logIdx !== filteredLogs.length - 1 ? (
                          <span
                            className="absolute top-4 left-4 -ml-px h-full w-0.5 bg-gray-200"
                            aria-hidden="true"
                          />
                        ) : null}
                        <div className="relative flex space-x-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-100">
                            <Activity className="h-4 w-4 text-primary-600" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div>
                              <div className="text-sm">
                                <span className="font-medium text-gray-900">
                                  {log.action || 'System activity'}
                                </span>
                              </div>
                              <div className="mt-1 flex items-center text-sm text-gray-500 space-x-4">
                                <div className="flex items-center">
                                  <User className="h-4 w-4 mr-1" />
                                  {log.user || 'System'}
                                </div>
                                <div className="flex items-center">
                                  <Calendar className="h-4 w-4 mr-1" />
                                  {log.createdAt ? formatDate(log.createdAt) : 'No date'}
                                </div>
                              </div>
                              {log.details && (
                                <div className="mt-2 text-sm text-gray-600">
                                  {log.details}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>
        )}
      </div>

      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <div className="flex">
          <div className="flex-shrink-0">
            <Activity className="h-5 w-5 text-yellow-400" />
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-yellow-800">
              Compliance & Security
            </h3>
            <div className="mt-2 text-sm text-yellow-700">
              <p>
                Audit logs are maintained in compliance with India's 2016 EHR Standards (ISO 22600) 
                and provide complete traceability of all system activities, data access, and user actions 
                for regulatory compliance and security monitoring.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}