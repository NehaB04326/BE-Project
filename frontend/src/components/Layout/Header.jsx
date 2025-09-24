import React, { useState, useEffect } from 'react';
import { Bell, User, LogOut } from 'lucide-react';
import { healthAPI } from '../../services/api';

export default function Header() {
  const [healthStatus, setHealthStatus] = useState(null);
  const [user] = useState({ name: 'Dr. Priya Sharma', role: 'Ayurveda Physician' });

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const response = await healthAPI.check();
        setHealthStatus(response.data);
      } catch (error) {
        console.error('Health check failed:', error);
        setHealthStatus({ status: 'error' });
      }
    };

    checkHealth();
    const interval = setInterval(checkHealth, 30000); // Check every 30 seconds

    return () => clearInterval(interval);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('abhaToken');
    window.location.href = '/login';
  };

  return (
    <div className="lg:pl-72">
      <div className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-x-4 border-b border-gray-200 bg-white px-4 shadow-clinical sm:gap-x-6 sm:px-6 lg:px-8">
        <div className="flex flex-1 items-center justify-between">
          <div className="flex items-center gap-x-4">
            <h1 className="text-lg font-semibold leading-7 text-gray-900">
              Electronic Medical Records - Traditional Medicine Integration
            </h1>
            {healthStatus && (
              <div className="flex items-center gap-x-2">
                <div className={`w-2 h-2 rounded-full ${
                  healthStatus.status === 'ok' ? 'bg-accent-500' : 'bg-red-500'
                }`}></div>
                <span className="text-sm text-gray-500">
                  {healthStatus.status === 'ok' ? 'System Online' : 'System Error'}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-x-4 lg:gap-x-6">
            <button
              type="button"
              className="relative rounded-full bg-white p-1 text-gray-400 hover:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
            >
              <span className="sr-only">View notifications</span>
              <Bell className="h-6 w-6" aria-hidden="true" />
            </button>

            <div className="hidden lg:block lg:h-6 lg:w-px lg:bg-gray-200" />

            <div className="flex items-center gap-x-3">
              <div className="flex items-center gap-x-2">
                <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center">
                  <User className="w-4 h-4 text-primary-600" />
                </div>
                <div className="hidden lg:block">
                  <div className="text-sm font-medium text-gray-900">{user.name}</div>
                  <div className="text-xs text-gray-500">{user.role}</div>
                </div>
              </div>
              
              <button
                onClick={handleLogout}
                className="rounded-full bg-white p-1 text-gray-400 hover:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
              >
                <span className="sr-only">Logout</span>
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}