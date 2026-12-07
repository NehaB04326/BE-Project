'use client';

import React from 'react';
import { Menu } from 'lucide-react';
import styles from './TopNavbar.module.css';

interface TopNavbarProps {
  title: string;
  subtitle?: string;
  onOpenMobileMenu: () => void;
}

export function TopNavbar({ title, subtitle, onOpenMobileMenu }: TopNavbarProps) {
  return (
    <header className={styles.navbar}>
      <div className={styles.left}>
        <button
          type="button"
          className={styles.menuBtn}
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>
        <div>
          <h1 className={styles.title}>{title}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
      </div>
    </header>
  );
}
