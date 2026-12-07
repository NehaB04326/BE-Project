'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Database,
  FileCode2,
  FileSpreadsheet,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Stethoscope,
  X,
} from 'lucide-react';
import styles from './Sidebar.module.css';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/translate', label: 'Translate', icon: ArrowLeftRight },
  { href: '/explorer', label: 'Explorer', icon: Database },
  { href: '/bulk', label: 'Bulk upload', icon: FileSpreadsheet },
  { href: '/fhir', label: 'FHIR', icon: FileCode2 },
  { href: '/consent', label: 'Consent', icon: ShieldCheck },
  { href: '/logs', label: 'Activity', icon: Activity },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();

  return (
    <>
      {mobileOpen && <div className={styles.backdrop} onClick={onCloseMobile} />}
      <aside
        className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''} ${
          mobileOpen ? styles.mobileOpen : ''
        }`}
        aria-label="Primary Navigation"
      >
        <div className={styles.brandHeader}>
          <Link href="/" className={styles.brandLink} onClick={onCloseMobile}>
            <div className={styles.logoMark}>
              <Stethoscope size={20} />
            </div>
            {!collapsed && (
              <div className={styles.brandText}>
                <span className={styles.brandTitle}>HealthCode Bridge</span>
              </div>
            )}
          </Link>

          <button
            type="button"
            className={styles.collapseBtn}
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>

          <button
            type="button"
            className={styles.mobileCloseBtn}
            onClick={onCloseMobile}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className={styles.navList}>
          
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onCloseMobile}
                className={`${styles.navItem} ${active ? styles.navActive : ''}`}
                title={collapsed ? item.label : undefined}
              >
                {active && <span className={styles.activeRail} aria-hidden="true" />}
                <Icon size={18} className={styles.navIcon} />
                {!collapsed && <span className={styles.navLabel}>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

      </aside>
    </>
  );
}
