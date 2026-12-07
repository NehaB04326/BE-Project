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
  { href: '/translate', label: 'Code Translation', icon: ArrowLeftRight },
  { href: '/explorer', label: 'Disease Explorer', icon: Database },
  { href: '/bulk', label: 'Bulk Translation', icon: FileSpreadsheet },
  { href: '/fhir', label: 'FHIR Bundle', icon: FileCode2 },
  { href: '/consent', label: 'Patient Consent', icon: ShieldCheck },
  { href: '/logs', label: 'Activity Logs', icon: Activity },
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
                <span className={styles.brandSub}>ABDM · FHIR R4</span>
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
          {!collapsed && <div className={styles.navSectionLabel}>Clinical Workspace</div>}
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

        <div className={styles.sidebarFooter}>
          {!collapsed ? (
            <div className={styles.standardBadge}>
              <div className={styles.standardDot} />
              <div>
                <div className={styles.standardTitle}>Interoperability Ready</div>
                <div className={styles.standardSub}>NAMASTE ↔ ICD-11 TM2</div>
              </div>
            </div>
          ) : (
            <div className={styles.standardDotOnly} title="Interoperability Ready" />
          )}
        </div>
      </aside>
    </>
  );
}
