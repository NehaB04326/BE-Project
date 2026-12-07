'use client';

import React from 'react';
import { LucideIcon } from 'lucide-react';
import styles from './StatCard.module.css';

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  tone?: 'teal' | 'blue' | 'emerald' | 'amber';
  loading?: boolean;
}

export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = 'teal',
  loading = false,
}: StatCardProps) {
  if (loading) {
    return (
      <div className={styles.card}>
        <div className="skeleton" style={{ width: '55%', height: 14, marginBottom: 14 }} />
        <div className="skeleton" style={{ width: '40%', height: 28, marginBottom: 10 }} />
        <div className="skeleton" style={{ width: '70%', height: 12 }} />
      </div>
    );
  }

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <span className={styles.label}>{label}</span>
        <div className={`${styles.iconBox} ${styles[tone]}`}>
          <Icon size={18} />
        </div>
      </div>
      <div className={styles.value}>{value}</div>
      {sublabel && <div className={styles.sublabel}>{sublabel}</div>}
    </div>
  );
}
