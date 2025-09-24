import React from 'react';
import { Database, Search, ArrowLeftRight, FileText } from 'lucide-react';
import StatsCard from '../components/Dashboard/StatsCard';
import RecentActivity from '../components/Dashboard/RecentActivity';

export default function Dashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-1 text-sm text-gray-600">
          NAMASTE & ICD-11 Traditional Medicine Integration System
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="NAMASTE Codes"
          value="4,547"
          icon={Database}
          trend="+12"
          trendDirection="up"
        />
        <StatsCard
          title="ICD-11 TM2 Mappings"
          value="529"
          icon={ArrowLeftRight}
          trend="+5"
          trendDirection="up"
        />
        <StatsCard
          title="Active Searches Today"
          value="156"
          icon={Search}
          trend="+23"
          trendDirection="up"
        />
        <StatsCard
          title="FHIR Bundles Processed"
          value="89"
          icon={FileText}
          trend="+8"
          trendDirection="up"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RecentActivity />
        
        <div className="bg-white shadow-clinical rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">
            System Status
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-500">NAMASTE Database</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-accent-100 text-accent-800">
                Operational
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-500">WHO ICD-11 API</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-accent-100 text-accent-800">
                Connected
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-500">FHIR Compliance</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-accent-100 text-accent-800">
                R4 Certified
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-500">ABHA Integration</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-accent-100 text-accent-800">
                Active
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-primary-50 border border-primary-200 rounded-lg p-6">
        <div className="flex">
          <div className="flex-shrink-0">
            <Database className="h-5 w-5 text-primary-400" />
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-primary-800">
              Traditional Medicine Integration
            </h3>
            <div className="mt-2 text-sm text-primary-700">
              <p>
                This system enables seamless integration between India's NAMASTE terminologies 
                and WHO's ICD-11 Traditional Medicine Module 2 (TM2), supporting dual-coding 
                for Ayurveda, Siddha, and Unani medical practices within FHIR-compliant EMR systems.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}