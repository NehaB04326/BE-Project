import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  Home, 
  Upload, 
  Search, 
  ArrowLeftRight, 
  FileText, 
  Shield, 
  Activity,
  Database,
  Settings
} from 'lucide-react';

const navigation = [
  { name: 'Dashboard', href: '/', icon: Home },
  { name: 'Upload NAMASTE', href: '/upload', icon: Upload },
  { name: 'Search Codes', href: '/search', icon: Search },
  { name: 'Code Mapping', href: '/mapping', icon: ArrowLeftRight },
  { name: 'FHIR Bundles', href: '/bundles', icon: FileText },
  { name: 'Consent Management', href: '/consent', icon: Shield },
  { name: 'Audit Logs', href: '/audit', icon: Activity },
  { name: 'Sync ICD-11', href: '/sync', icon: Database },
];

export default function Sidebar() {
  const location = useLocation();

  return (
    <div className="hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:w-72 lg:flex-col">
      <div className="flex grow flex-col gap-y-5 overflow-y-auto bg-white border-r border-gray-200 px-6 pb-4">
        <div className="flex h-16 shrink-0 items-center">
          <div className="flex items-center">
            <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
              <Settings className="w-5 h-5 text-white" />
            </div>
            <span className="ml-3 text-xl font-semibold text-gray-900">
              NAMASTE EMR
            </span>
          </div>
        </div>
        <nav className="flex flex-1 flex-col">
          <ul role="list" className="flex flex-1 flex-col gap-y-7">
            <li>
              <ul role="list" className="-mx-2 space-y-1">
                {navigation.map((item) => {
                  const isActive = location.pathname === item.href;
                  return (
                    <li key={item.name}>
                      <Link
                        to={item.href}
                        className={`
                          group flex gap-x-3 rounded-md p-2 text-sm leading-6 font-semibold transition-colors
                          ${isActive 
                            ? 'bg-primary-50 text-primary-700' 
                            : 'text-gray-700 hover:text-primary-700 hover:bg-gray-50'
                          }
                        `}
                      >
                        <item.icon
                          className={`h-5 w-5 shrink-0 ${
                            isActive ? 'text-primary-700' : 'text-gray-400 group-hover:text-primary-700'
                          }`}
                          aria-hidden="true"
                        />
                        {item.name}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </li>
          </ul>
        </nav>
      </div>
    </div>
  );
}