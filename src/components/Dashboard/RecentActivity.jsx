import React from 'react';
import { Clock } from 'lucide-react';

const activities = [
  {
    id: 1,
    action: 'NAMASTE CSV uploaded',
    user: 'Dr. Priya Sharma',
    timestamp: '2 minutes ago',
    status: 'success'
  },
  {
    id: 2,
    action: 'ICD-11 sync completed',
    user: 'System',
    timestamp: '15 minutes ago',
    status: 'success'
  },
  {
    id: 3,
    action: 'Code mapping generated for N1234',
    user: 'Dr. Amit Kumar',
    timestamp: '1 hour ago',
    status: 'success'
  },
  {
    id: 4,
    action: 'FHIR Bundle processed',
    user: 'Dr. Sunita Reddy',
    timestamp: '2 hours ago',
    status: 'success'
  },
];

export default function RecentActivity() {
  return (
    <div className="bg-white shadow-clinical rounded-lg">
      <div className="px-4 py-5 sm:p-6">
        <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
          Recent Activity
        </h3>
        <div className="flow-root">
          <ul className="-mb-8">
            {activities.map((activity, activityIdx) => (
              <li key={activity.id}>
                <div className="relative pb-8">
                  {activityIdx !== activities.length - 1 ? (
                    <span
                      className="absolute top-4 left-4 -ml-px h-full w-0.5 bg-gray-200"
                      aria-hidden="true"
                    />
                  ) : null}
                  <div className="relative flex space-x-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-100">
                      <Clock className="h-4 w-4 text-accent-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div>
                        <div className="text-sm text-gray-900">
                          <span className="font-medium">{activity.action}</span>
                        </div>
                        <p className="mt-0.5 text-sm text-gray-500">
                          by {activity.user} • {activity.timestamp}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}