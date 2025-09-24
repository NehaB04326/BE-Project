import React from 'react';

export default function StatsCard({ title, value, icon: Icon, trend, trendDirection }) {
  return (
    <div className="overflow-hidden rounded-lg bg-white px-4 py-5 shadow-clinical sm:p-6">
      <div className="flex items-center">
        <div className="flex-shrink-0">
          <Icon className="h-8 w-8 text-primary-600" aria-hidden="true" />
        </div>
        <div className="ml-5 w-0 flex-1">
          <dl>
            <dt className="text-sm font-medium text-gray-500 truncate">{title}</dt>
            <dd className="flex items-baseline">
              <div className="text-2xl font-semibold text-gray-900">{value}</div>
              {trend && (
                <div className={`ml-2 flex items-baseline text-sm font-semibold ${
                  trendDirection === 'up' ? 'text-accent-600' : 'text-red-600'
                }`}>
                  {trend}
                </div>
              )}
            </dd>
          </dl>
        </div>
      </div>
    </div>
  );
}